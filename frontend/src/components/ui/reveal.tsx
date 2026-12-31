"use client";

import { type ReactNode, useState } from "react";

type Props = { open: boolean; keep?: boolean; id?: string; children: ReactNode };

/** Opens and closes its content smoothly. Closed content is removed, unless `keep` is set. */
export function Reveal({ open, keep = false, id, children }: Props) {
  const [present, setPresent] = useState(open || keep);
  if (open && !present) setPresent(true);
  return (
    <div
      id={id}
      className="reveal"
      data-open={open ? "" : undefined}
      inert={!open}
      onTransitionEnd={(event) => {
        if (event.target === event.currentTarget && event.propertyName === "grid-template-rows" && !open && !keep) {
          setPresent(false);
        }
      }}
    >
      <div>{present && children}</div>
    </div>
  );
}
