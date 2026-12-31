import type { ReactNode } from "react";

const tones = { calm: "bg-soft", pop: "bg-pop text-on-pop", bad: "bg-bad-soft text-bad" };

/** A short word about the state of something. */
export function Label({ tone = "calm", children }: { tone?: keyof typeof tones; children: ReactNode }) {
  return (
    <span className={`inline-block rounded-[0.625rem] px-3 py-1 text-small font-[660] whitespace-nowrap ${tones[tone]}`}>
      {children}
    </span>
  );
}

export function NewLabel() {
  return (
    <span className="ml-1 inline-block rounded-[0.625rem] bg-pop px-2 py-0.5 text-tiny font-[680] tracking-normal whitespace-nowrap text-on-pop">
      New
    </span>
  );
}
