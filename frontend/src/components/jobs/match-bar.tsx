/** How well a job fits, as a bar from 0 to 100. The number is always written next to it. */
export function MatchBar({ score, low = false, selected = false }: { score: number | null; low?: boolean; selected?: boolean }) {
  return (
    <div
      aria-hidden="true"
      className={`h-1.75 overflow-hidden rounded-pill ${selected ? "wide:bg-selected-track max-wide:bg-track" : "bg-track"}`}
    >
      <div
        className={`h-full rounded-pill transition-[translate] duration-400 ease-app ${low ? "bg-muted" : "bg-accent"} ${selected ? "wide:bg-white" : ""}`}
        style={{ translate: `${(score ?? -1) - 100}% 0` }}
      />
    </div>
  );
}
