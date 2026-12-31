import type { FoundJob } from "../jobs/job.js";

type RankedJob = Pick<FoundJob, "title" | "company" | "skills" | "description" | "postedAt">;
export type Wanted = { titles: string[]; skills: string[] };

/** A job needs a similar title, or part of one together with some of the skills. */
const MINIMUM = 30;
const FOR_TITLE = 60;
const SKILL_IN_TITLE = 12;
const SKILL_IN_TEXT = 6;
const MOST_FOR_SKILLS = 40;
/** Some companies post the same work many times. */
const MOST_PER_COMPANY = 3;

/** Words that say how senior a job is or what it is like, but not what the work is. */
const EMPTY_WORDS = new Set(
  "a an and at for in of on or the to with senior sr junior jr mid lead principal staff head chief associate assistant trainee intern internship graduate entry level fresher remote hybrid onsite full-time part-time contract i ii iii".split(" "),
);
/** Different words for the same work. */
const SAME: Record<string, string> = {
  engineer: "developer", engineering: "developer", programmer: "developer", development: "developer", coder: "developer",
  frontend: "front-end", backend: "back-end", fullstack: "full-stack", ui: "design", ux: "design", designer: "design",
  application: "software", applications: "software", swe: "software", ml: "machine",
};
/** Words that many kinds of jobs share. Alone they do not make two titles similar. */
const WEAK = new Set(["developer", "manager", "officer", "executive", "specialist", "analyst", "consultant", "coordinator"]);

function words(title: string): Set<string> {
  const text = title.toLowerCase().replace(/\b(full|front|back)[\s-]?(stack|end)\b/g, "$1-$2");
  const found = text.match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}+#.-]*/gu) ?? [];
  return new Set(found.map((word) => word.replace(/[.-]+$/, "")).map((word) => SAME[word] ?? word).filter((word) => !EMPTY_WORDS.has(word)));
}

/** How much of a wanted title is in the job's title, from 0 to 1. */
function similarity(wanted: Set<string>, title: Set<string>): number {
  if (wanted.size === 0) return 0;
  let shared = 0;
  let all = 0;
  for (const word of wanted) {
    const weight = WEAK.has(word) ? 1 : 2;
    all += weight;
    if (title.has(word)) shared += weight;
  }
  return shared / all;
}

/** Finds a skill as a whole word: "Java" is not in "JavaScript", and "C" is not in "C#". */
export function skillPattern(skill: string): RegExp {
  const name = skill.trim().replace(/\.?js$/i, (end) => (skill.trim().length > end.length ? "" : end));
  const optionalJs = name === skill.trim() ? "" : "(?:\\.?js)?";
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
  const before = /^[\p{L}\p{N}]/u.test(name) ? "(?<![\\p{L}\\p{N}])" : "";
  // Short names such as "R" and "Go" are also normal words or initials.
  const isShort = name.length <= 2;
  return new RegExp(`${before}${escaped}${optionalJs}(?![\\p{L}\\p{N}+#${isShort ? "&" : ""}])`, isShort ? "u" : "iu");
}

/** Points from 0 to 100 for how well a job seems to fit. Only words are compared, without AI. */
export function points(job: Omit<RankedJob, "company">, { titles, skills }: Wanted): number {
  const title = words(job.title);
  const forTitle = FOR_TITLE * Math.max(0, ...titles.map((wanted) => similarity(words(wanted), title)));
  const text = `${job.skills.join("\n")}\n${job.description}`;
  const forSkills = skills.map(skillPattern).reduce(
    (sum, skill) => sum + (skill.test(job.title) ? SKILL_IN_TITLE : skill.test(text) ? SKILL_IN_TEXT : 0),
    0,
  );
  return Math.round(forTitle + Math.min(forSkills, MOST_FOR_SKILLS));
}

/** The best jobs first, without those that seem unrelated. */
export function pickBest<T extends RankedJob>(jobs: T[], wanted: Wanted, most: number): T[] {
  const perCompany = new Map<string, number>();
  return jobs
    .map((job) => ({ job, points: points(job, wanted) }))
    .filter((entry) => entry.points >= MINIMUM)
    .sort((a, b) => b.points - a.points || (b.job.postedAt?.getTime() ?? 0) - (a.job.postedAt?.getTime() ?? 0))
    .filter(({ job }) => {
      const company = job.company.trim().toLowerCase();
      const count = (perCompany.get(company) ?? 0) + 1;
      perCompany.set(company, count);
      return count <= MOST_PER_COMPANY;
    })
    .slice(0, most)
    .map(({ job }) => job);
}
