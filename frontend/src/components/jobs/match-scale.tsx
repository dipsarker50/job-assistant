import Link from "next/link";

type Point = { id: string; title: string; company: string; score: number; href?: string };

/** Dots closer than this many points would touch, so the next one sits above. */
const APART = 5;
/** Height of one level of dots, in pixels. */
const STEP = 26;

/** Every job as a dot between 0 and 100. The yellow part holds the good matches. */
export function MatchScale({ points, threshold }: { points: Point[]; threshold: number }) {
  const tops: number[] = [];
  const dots = points
    .toSorted((a, b) => a.score - b.score)
    .map((point) => {
      const free = tops.findIndex((last) => point.score - last >= APART);
      const level = free === -1 ? tops.length : free;
      tops[level] = point.score;
      return { ...point, level };
    });
  const height = Math.max(tops.length, 3) * STEP + 18;

  return (
    <div className="px-3 pt-8">
      <ul className="relative border-b-2 border-ink" style={{ height }}>
        <li aria-hidden="true" className="absolute inset-y-0 right-0" style={{ left: `${threshold}%` }}>
          <span className="scale-zone absolute inset-0 rounded-t-control bg-mark" />
          <span className="absolute right-0 bottom-full mb-1.5 text-[0.9375rem] font-semibold whitespace-nowrap">
            Good match, {threshold}+
          </span>
        </li>
        {dots.map((dot) => {
          const good = dot.score >= threshold;
          const look = `block size-3 rounded-full min-[24rem]:size-4 border-2 sm:size-5 ${good ? "border-on-mark bg-on-mark" : "border-ink bg-surface"}`;
          return (
            <li
              key={dot.id}
              className="group absolute bottom-1.5 z-1 transition-[translate,left] duration-500 ease-(--spring) hover:z-10 focus-within:z-10"
              style={{ left: `${dot.score}%`, translate: `-50% ${-dot.level * STEP}px` }}
            >
              <span className="scale-dot block" style={{ animationDelay: `${120 + dot.score * 4}ms` }}>
                {dot.href ? (
                  <Link
                    href={dot.href}
                    transitionTypes={["nav-forward"]}
                    aria-label={`${dot.title}, ${dot.company}, ${dot.score} out of 100`}
                    className={`${look} transition-[scale] duration-400 ease-(--spring-lively) hover:scale-125 active:scale-110`}
                  />
                ) : (
                  <span className={look} />
                )}
              </span>
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute bottom-full scale-label mb-2 w-max max-w-[min(14rem,45vw)] rounded-control bg-action px-3 py-2 text-sm text-on-action ${dot.score > 50 ? "right-0 origin-bottom-right" : "left-0 origin-bottom-left"}`}
              >
                <strong>{dot.score}</strong> {dot.title}
                <span className="block opacity-80">{dot.company}</span>
              </span>
            </li>
          );
        })}
      </ul>
      <div aria-hidden="true" className="relative mt-1 h-5 text-sm text-muted">
        {[0, 50, 100].map((mark) => (
          <span key={mark} className="absolute -translate-x-1/2" style={{ left: `${mark}%` }}>
            {mark}
          </span>
        ))}
      </div>
    </div>
  );
}
