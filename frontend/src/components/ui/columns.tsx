import type { ReactNode } from "react";

/** A wide and a narrow column of panels. On a phone, one below the other. */
export function Columns({ children, even = false }: { children: ReactNode; even?: boolean }) {
  return (
    <div className={`grid grid-cols-[minmax(0,1fr)] gap-5 wide:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] ${even ? "" : "items-start"}`}>{children}</div>
  );
}

export function Column({ children }: { children: ReactNode }) {
  return <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5">{children}</div>;
}
