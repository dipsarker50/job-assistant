import Link from "@/components/ui/link";
import type { CSSProperties } from "react";
import { isGoodMatch } from "@/lib/next-step";

type Point = { id: string; title: string; company: string; score: number; href?: string };

/** Puts a dot one level higher when it would touch the one before it. `apart` is in points of score. */
function levels(points: Point[], apart: number) {
  const ends: number[] = [];
  return points.map(({ score }) => {
    const free = ends.findIndex((end) => score - end >= apart);
    const level = free === -1 ? ends.length : free;
    ends[level] = score;
    return level;
  });
}

const dot = (score: number, threshold: number) =>
  `grid size-11.5 place-items-center rounded-full border-4 border-card bg-clip-padding text-small font-bold ${isGoodMatch(score, threshold) ? "bg-accent-fill text-white" : "bg-track"}`;

/** Every job on a line from 0 to 100. The blue part starts at the user's limit. */
export function MatchScale({ points, threshold }: { points: Point[]; threshold: number }) {
  const sorted = points.toSorted((a, b) => a.score - b.score);
  // On a phone the line is short, so dots touch sooner.
  const narrow = levels(sorted, 15);
  const wide = levels(sorted, 8);
  return (
    <div
      className="px-5.5 [--level:var(--narrow)] wide:[--level:var(--wide)]"
      style={{ "--narrow": Math.max(0, ...narrow), "--wide": Math.max(0, ...wide) } as CSSProperties}
    >
      <div className="relative" style={{ height: "calc(var(--level) * 50px + 46px)" }}>
        <div aria-hidden="true" className="absolute inset-x-0 bottom-5 h-1.75 overflow-hidden rounded-pill bg-track">
          <div className="absolute inset-y-0 right-0 bg-accent" style={{ left: `${threshold}%` }} />
        </div>
        <ul>
          {sorted.map((job, index) => (
            <li
              key={job.id}
              className="absolute bottom-0 [--level:var(--narrow)] wide:[--level:var(--wide)]"
              style={
                {
                  left: `${job.score}%`,
                  translate: "-50% calc(var(--level) * -50px)",
                  "--narrow": narrow[index],
                  "--wide": wide[index],
                } as CSSProperties
              }
            >
              {job.href ? (
                <Link
                  href={job.href}
                  title={`${job.title}, ${job.company}`}
                  aria-label={`${job.title}, ${job.company}, score ${job.score}`}
                  className={`press ${dot(job.score, threshold)}`}
                >
                  {job.score}
                </Link>
              ) : (
                <span className={dot(job.score, threshold)}>{job.score}</span>
              )}
            </li>
          ))}
        </ul>
      </div>
      <div aria-hidden="true" className="relative mt-2 h-6 text-small font-semibold">
        {threshold > 15 && <span className="absolute left-0 -translate-x-1/2">0</span>}
        <span className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${Math.min(Math.max(threshold, 10), 90)}%` }}>
          Your limit, {threshold}
        </span>
        {threshold < 75 && <span className="absolute left-full -translate-x-1/2">100</span>}
      </div>
    </div>
  );
}
