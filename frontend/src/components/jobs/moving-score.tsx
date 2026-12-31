import { type ComponentProps, ViewTransition } from "react";
import { Score } from "@/components/jobs/score";

/** A score that travels with its job from one page to the next. Use it once per job on a page. */
export function MovingScore({ id, ...props }: ComponentProps<typeof Score> & { id: string }) {
  return (
    <ViewTransition name={`score-${id}`} share="morph" default="none">
      <Score {...props} />
    </ViewTransition>
  );
}
