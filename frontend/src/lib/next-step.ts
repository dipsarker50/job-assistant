import { formatDay, sourceNames } from "@/lib/jobs";
import type { CvState, JobStatus, JobSummary } from "@/types";

type Scored = Pick<JobSummary, "status" | "scoring" | "score" | "evaluation" | "cv">;

/** The user's turn, already done, or nothing to do. */
export type Tone = "todo" | "done" | "none";
export type NextStep = {
  text: string;
  tone: Tone;
  /** What the user can do now, for the main button. */
  action: "create" | "review" | "apply" | null;
};

const afterApplying: Partial<Record<JobStatus, NextStep>> = {
  applied: { text: "You applied", tone: "done", action: null },
  interview: { text: "You have an interview", tone: "done", action: null },
  offer: { text: "You have an offer", tone: "done", action: null },
  rejected: { text: "Rejected", tone: "none", action: null },
  hidden: { text: "Hidden", tone: "none", action: null },
};

export const isGoodMatch = (score: number | null, threshold: number) => score !== null && score >= threshold;

/** AI has reached its limit or cannot be reached. Then "error" says why, and writing continues by itself. */
export const isWaiting = ({ status, error }: Pick<CvState, "status" | "error">) => status === "pending" && error !== null;

/** People with a PDF or Word CV apply with that file, so there is no CV to create. */
const hasOwnFile = (job: Scored) => job.cv?.kind === "file";

/** One short line that says what to do next with a job. */
export function nextStep(job: Scored, cv: CvState | null, threshold: number): NextStep {
  const after = afterApplying[job.status];
  if (after) return after;
  if (cv && isWaiting(cv)) return { text: "Your CV waits for AI", tone: "none", action: null };
  if (cv?.status === "pending") return { text: "AI is writing your CV…", tone: "todo", action: null };
  if (cv?.approvedAt) return { text: "CV ready. You can apply.", tone: "todo", action: "apply" };
  if (cv) return { text: "CV written. Please review it.", tone: "todo", action: "review" };
  if (job.scoring === "pending") return { text: "Checking with your CV…", tone: "todo", action: null };
  const create = hasOwnFile(job) ? null : "create";
  if (job.score === null) return { text: "AI could not score this job", tone: "none", action: create };
  if (isGoodMatch(job.score, threshold)) {
    if (!create) return { text: "Good match. Apply with your own CV.", tone: "todo", action: "apply" };
    return { text: "Good match. Create a CV next.", tone: "todo", action: "create" };
  }
  const missing = job.evaluation?.failedRequirement;
  return { text: missing ? `Missing a must-have: ${missing}` : "Low match for your CV", tone: "none", action: create };
}

export type Step = { name: string; note: string; tone: Tone };

/** The way of a job: found, scored, CV, applied. */
export function jobSteps(
  job: Scored & Pick<JobSummary, "source" | "deadline">,
  cv: CvState | null,
  threshold: number,
): Step[] {
  const applied = job.status === "applied" || job.status === "interview" || job.status === "offer";
  const { action } = nextStep(job, cv, threshold);
  const good = isGoodMatch(job.score, threshold);
  const cvStep: Step = cv?.approvedAt
    ? { name: "CV", note: "PDF ready", tone: "done" }
    : cv?.status === "pending"
      ? { name: "CV", note: isWaiting(cv) ? "Waiting for AI" : "AI is writing…", tone: "todo" }
      : cv
        ? { name: action === "review" ? "Review CV" : "CV", note: "Waiting for you", tone: action === "review" ? "todo" : "none" }
        : hasOwnFile(job)
          ? { name: "CV", note: "Your own file", tone: "done" }
          : { name: good && action ? "Create CV" : "CV", note: "Not written yet", tone: good && action ? "todo" : "none" };
  return [
    { name: "Found", note: job.source === "pasted" ? "You pasted it" : `On ${sourceNames[job.source]}`, tone: "done" },
    job.scoring === "pending"
      ? { name: "Scored", note: "Checking with your CV…", tone: "none" }
      : job.score === null
        ? { name: "Scored", note: "No score", tone: "none" }
        : { name: "Scored", note: job.cv ? `With ${job.cv.name}` : "", tone: "done" },
    cvStep,
    applied
      ? { name: "You applied", note: "", tone: "done" }
      : {
          name: "You apply",
          note: job.deadline ? `Before ${formatDay(job.deadline)}` : "",
          tone: action === "apply" ? "todo" : "none",
        },
  ];
}
