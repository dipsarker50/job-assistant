import { type ReactNode, ViewTransition } from "react";

/** Wraps a page, so that it fades in and rises when it opens. */
export function PageMotion({ children }: { children: ReactNode }) {
  return (
    <ViewTransition enter="page" exit="page" default="none">
      <div>{children}</div>
    </ViewTransition>
  );
}
