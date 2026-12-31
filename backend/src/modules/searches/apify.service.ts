import { Inject, Injectable, Logger, UnprocessableEntityException } from "@nestjs/common";
import { isOffline } from "../../common/is-offline.js";
import { ENV, type Env } from "../../config/env.js";
import { CredentialsService } from "../credentials/credentials.service.js";

const API = "https://api.apify.com/v2";
const MAX_MINUTES = 15;
/** Far above the normal price of 100 jobs (about $0.30), but stops a runaway bill. */
const MAX_COST_USD = 1;
/** A run that is already paid for is worth waiting for: about ten minutes without a connection. */
const OFFLINE_TRIES = 60;
const RUN_ID = /^[\w-]{1,50}$/;

type Run = { id?: unknown; status?: unknown; defaultDatasetId?: unknown };

/** Runs scrapers on Apify with the user's own key. */
@Injectable()
export class ApifyService {
  private readonly logger = new Logger(ApifyService.name);

  constructor(
    @Inject(ENV) private readonly env: Env,
    @Inject(CredentialsService) private readonly credentials: CredentialsService,
  ) {}

  /** Whether there is a connection to Apify. Uses no key and costs nothing. */
  async isReachable(): Promise<boolean> {
    try {
      const response = await fetch(this.env.APIFY_TEST_URL ?? API, { signal: AbortSignal.timeout(10_000) });
      await response.body?.cancel();
      return true;
    } catch {
      return false;
    }
  }

  /** Proves that the saved key works. Starts nothing and costs nothing. */
  async checkKey(userId: string): Promise<void> {
    await this.call(userId, "/users/me", undefined, false);
  }

  /** Starts a paid run and returns its id. */
  async start(userId: string, actorId: string, input: object): Promise<string> {
    const limits = `timeout=${MAX_MINUTES * 60}&maxTotalChargeUsd=${MAX_COST_USD}`;
    const run = await this.call<Run>(userId, `/acts/${actorId}/runs?${limits}`, input);
    return checkId(run.id);
  }

  /** Waits for a run to finish and returns its results. */
  async collect(userId: string, runId: string, limit: number): Promise<Record<string, unknown>[]> {
    const path = `/actor-runs/${checkId(runId)}`;
    const deadline = Date.now() + (MAX_MINUTES + 2) * 60_000;
    while (Date.now() < deadline) {
      const run = await this.call<Run>(userId, `${path}?waitForFinish=30`);
      if (run.status === "SUCCEEDED") {
        const items = await this.call<unknown>(
          userId,
          `/datasets/${checkId(run.defaultDatasetId)}/items?clean=true&limit=${limit}`,
        );
        return Array.isArray(items)
          ? items.filter((item): item is Record<string, unknown> => typeof item === "object" && item !== null)
          : [];
      }
      if (run.status !== "READY" && run.status !== "RUNNING") {
        throw new UnprocessableEntityException("The job website search did not finish. Please try again.");
      }
      await new Promise((resolve) => setTimeout(resolve, 1_000));
    }
    throw new UnprocessableEntityException("The search took too long. Ask for fewer jobs.");
  }

  /** Impatient calls are for someone who is waiting for the answer. */
  private async call<T>(userId: string, path: string, body?: object, patient = true): Promise<T> {
    const key = await this.credentials.reveal(userId, "apify");
    if (!key) throw new UnprocessableEntityException("Add your Apify key in Settings first");
    // Starting a run is never repeated: it could charge the user twice.
    const repeat = patient && !body;
    let attemptsLeft = repeat ? 3 : 0;
    let offlineTries = repeat ? OFFLINE_TRIES : 0;
    for (;;) {
      let status = 0;
      let offline = false;
      try {
        const response = await fetch((this.env.APIFY_TEST_URL ?? API) + path, {
          method: body ? "POST" : "GET",
          headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
          body: body && JSON.stringify(body),
          redirect: "error",
          signal: AbortSignal.timeout(patient ? 60_000 : 15_000),
        });
        status = response.status;
        if (response.ok) {
          const reply = (await response.json()) as { data?: T };
          return (Array.isArray(reply) ? reply : reply.data) as T;
        }
      } catch (error) {
        offline = isOffline(error);
        this.logger.warn(`Apify failed: ${error instanceof Error ? error.name : "unknown"}`);
      }
      if (status) this.logger.warn(`Apify returned ${status}`);
      if (offline && offlineTries-- > 0) {
        await new Promise((resolve) => setTimeout(resolve, 10_000));
        continue;
      }
      const temporary = status === 0 || status === 429 || status >= 500;
      if (!temporary || attemptsLeft-- <= 0) throw new UnprocessableEntityException(explain(status));
      await new Promise((resolve) => setTimeout(resolve, 3_000));
    }
  }
}

function explain(status: number): string {
  if (status === 401) return "Apify did not accept your key";
  if (status === 402) return "Your Apify account has no credit left";
  if (status === 403) return "Your Apify account may not use this job search. Open it once on apify.com to allow it.";
  if (status === 429) return "Apify says you have reached a limit. Try again later.";
  if (status === 0) return "Apify could not be reached. Check your internet connection and try again.";
  return "Apify had a problem. Please try again.";
}

/** Ids become part of a web address, so check them. */
function checkId(id: unknown): string {
  if (typeof id === "string" && RUN_ID.test(id)) return id;
  throw new UnprocessableEntityException("Apify gave an unexpected answer. Please try again.");
}
