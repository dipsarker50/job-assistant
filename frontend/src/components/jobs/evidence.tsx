import type { Evaluation } from "@/types";

/** Why a job got its score: what fits beside what is missing. */
export function Evidence({ evaluation, stacked = false }: { evaluation: Evaluation; stacked?: boolean }) {
  return (
    <div className="grid gap-4">
      {evaluation.failedRequirement && (
        <p className="font-medium break-words text-danger">Missing a must-have: {evaluation.failedRequirement}</p>
      )}
      <p className="max-w-[64ch] break-words">{evaluation.summary}</p>
      <div className={`grid gap-x-8 gap-y-4 ${stacked ? "" : "sm:grid-cols-2"}`}>
        <Points title="What fits" sign="+" points={evaluation.strengths} />
        <Points title="What is missing" sign="−" points={evaluation.gaps} />
      </div>
    </div>
  );
}

function Points({ title, sign, points }: { title: string; sign: string; points: string[] }) {
  if (points.length === 0) return null;
  return (
    <div className="min-w-0">
      <h3 className="font-semibold">{title}</h3>
      <ul className="mt-2 grid gap-2 text-[0.9375rem]">
        {points.map((point) => (
          <li key={point} className="grid grid-cols-[1.25rem_1fr]">
            <span aria-hidden="true" className="font-bold">
              {sign}
            </span>
            <span className="min-w-0 break-words">{point}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
