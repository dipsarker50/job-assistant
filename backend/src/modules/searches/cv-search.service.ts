import { Inject, Injectable, Logger, UnprocessableEntityException } from "@nestjs/common";
import { ENV, type Env } from "../../config/env.js";
import { UserDatabase } from "../../database/user-database.service.js";
import type { JobSearch } from "../../generated/prisma/client.js";
import type { FoundJob } from "../jobs/job.js";
import { JobsService } from "../jobs/jobs.service.js";
import { ApifyService } from "./apify.service.js";
import { type CountryCode, countryOf, JOBS_PER_TASK, type Task } from "./countries.js";
import type { CvSearch } from "./dto/search.dto.js";
import { fits } from "./filters.js";
import { pickBest } from "./rank.js";
import { bayt } from "./sources/bayt.js";
import { bdjobs } from "./sources/bdjobs.js";
import { glassdoor } from "./sources/glassdoor.js";
import { searchHimalayas } from "./sources/himalayas.js";
import { indeed } from "./sources/indeed.js";
import { linkedin } from "./sources/linkedin.js";
import type { JobSource, SearchQuery } from "./sources/source.js";

const AT_ONCE = 2;
/** Less than the 30 minutes that the queue allows. */
const MOST_MS = 25 * 60_000;
const SOURCES = { linkedin, bdjobs, indeed, glassdoor, bayt } satisfies Record<string, JobSource>;
const NAMES = { linkedin: "LinkedIn", bdjobs: "Bdjobs", indeed: "Indeed", glassdoor: "Glassdoor", bayt: "Bayt", himalayas: "Himalayas" };

type Found = { job: FoundJob; country: CountryCode | null };

/** Looks on several websites, then keeps the jobs that seem to fit the CV best. */
@Injectable()
export class CvSearchService {
  private readonly logger = new Logger(CvSearchService.name);

  constructor(
    @Inject(ENV) private readonly env: Env,
    @Inject(UserDatabase) private readonly database: UserDatabase,
    @Inject(ApifyService) private readonly apify: ApifyService,
    @Inject(JobsService) private readonly jobs: JobsService,
  ) {}

  async run(userId: string, search: JobSearch) {
    // Only SearchesService writes these columns.
    const wanted = search.filters as CvSearch;
    const tasks = search.runs as Task[];
    const { found, error } = await this.collect(userId, search.id, wanted, tasks);

    const unique = withoutRepeats(found);
    const known = await this.knownJobs(userId, search.id);
    const fresh = unique.filter(({ job }) => !known.has(jobKey(job)));
    const fitting = fresh.filter(({ job, country }) => fits(job, wanted.filters, country)).map(({ job }) => job);
    const best = pickBest(fitting, wanted, search.maxJobs);
    await this.jobs.addFound(userId, best, { searchId: search.id, cvId: search.cvId });
    // Counted, so that the number is also right when a restarted worker comes here again.
    const added = await this.database.run(userId, (tx) => tx.job.count({ where: { userId, searchId: search.id } }));
    return { found: unique.length, added, leftOut: Math.max(fresh.length - added, 0), error };
  }

  /** Runs every task. One that fails does not stop the others. */
  private async collect(userId: string, searchId: string, wanted: CvSearch, tasks: Task[]) {
    let saving: Promise<unknown> = Promise.resolve();
    /** Saved at once and in order, so that a restarted worker never pays for the same run again. */
    const save = () => {
      const runs = structuredClone(tasks);
      saving = saving.then(() =>
        this.database.run(userId, (tx) => tx.jobSearch.updateMany({ where: { id: searchId, userId }, data: { runs } })),
      );
      return saving;
    };
    const found: Found[] = [];
    const problems: { source: Task["source"]; message: string }[] = [];
    const waiting = [...tasks];
    let timer: NodeJS.Timeout | undefined;
    const timeIsUp = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new UnprocessableEntityException("This took too long.")), MOST_MS);
    });
    timeIsUp.catch(() => {});

    const work = async () => {
      for (let task = waiting.shift(); task; task = waiting.shift()) {
        try {
          found.push(...(await Promise.race([timeIsUp, this.fetch(userId, wanted, task, save)])));
        } catch (problem) {
          const expected = problem instanceof UnprocessableEntityException;
          if (!expected) this.logger.error(`${task.source} failed: ${problem instanceof Error ? problem.name : "unknown"}`);
          problems.push({ source: task.source, message: expected ? problem.message : "Something went wrong." });
        }
      }
    };
    await Promise.all(Array.from({ length: AT_ONCE }, work));
    clearTimeout(timer);

    if (problems.length === tasks.length) throw new UnprocessableEntityException(problems[0]?.message ?? "Nothing to search");
    return { found, error: explain(problems) };
  }

  private async fetch(userId: string, { filters }: CvSearch, task: Task, save: () => Promise<unknown>): Promise<Found[]> {
    const { postedWithinDays, jobType, remoteOnly: remote } = filters;
    if (task.source === "himalayas") {
      const query = { title: task.title, home: task.country, postedWithinDays };
      return (await searchHimalayas(query, this.env.HIMALAYAS_TEST_URL)).map((job) => ({ job, country: null }));
    }
    const source: JobSource = SOURCES[task.source];
    const query: SearchQuery = {
      ...{ keyword: task.title, country: task.country, maxJobs: JOBS_PER_TASK, postedWithinDays, jobType, remote },
      ...{ location: "", jobLevel: "" },
      ...(task.country === "GB" ? { visaSponsorship: filters.visaSponsorship } : {}),
    };
    // LinkedIn has no country setting, only a place.
    if (task.source === "linkedin") query.location = countryOf(task.country).name;
    if (!task.apifyRunId) {
      task.apifyRunId = await this.apify.start(userId, source.actorId, source.buildInput(query));
      await save();
    }
    const items = await this.apify.collect(userId, task.apifyRunId, source.fetchCount?.(query) ?? JOBS_PER_TASK);
    return items.flatMap((item) => {
      const job = source.readJob(item, query);
      return job ? [{ job, country: task.country }] : [];
    });
  }

  /** Jobs the user already has, also hidden ones, but not those of this search. */
  private async knownJobs(userId: string, searchId: string): Promise<Set<string>> {
    const jobs = await this.database.run(userId, (tx) =>
      tx.job.findMany({ where: { userId }, select: { title: true, company: true, searchId: true } }),
    );
    return new Set(jobs.filter((job) => job.searchId !== searchId).map(jobKey));
  }
}

/** Websites write the same place differently, so the place does not count here. */
export function jobKey({ title, company }: { title: string; company: string }): string {
  return [title, company].map((part) => part.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}\p{M}+#]+/gu, " ").trim()).join("|");
}

/** Of the same job on two websites, keeps the one with the longer description. */
export function withoutRepeats(found: Found[]): Found[] {
  const kept = new Map<string, Found>();
  for (const entry of found) {
    const key = jobKey(entry.job);
    const other = kept.get(key);
    if (!other || other.job.description.length < entry.job.description.length) kept.set(key, entry);
  }
  return [...kept.values()];
}

/** For example "Glassdoor: Apify had a problem. Please try again." */
function explain(problems: { source: Task["source"]; message: string }[]): string | null {
  if (problems.length === 0) return null;
  const lines = new Set(problems.map(({ source, message }) => `${NAMES[source]}: ${message}`));
  return `Some searches did not work. ${[...lines].join(" ")}`;
}
