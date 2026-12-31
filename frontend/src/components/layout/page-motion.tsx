import { type ReactNode, ViewTransition } from "react";

const motion = { "nav-forward": "forward", "nav-back": "back", default: "page" };

/** Wraps a page. Opening something moves forward, going back moves back, and other pages settle in place. */
export function PageMotion({ children }: { children: ReactNode }) {
  return (
    <ViewTransition enter={motion} exit={motion} default="none">
      <div>{children}</div>
    </ViewTransition>
  );
}
