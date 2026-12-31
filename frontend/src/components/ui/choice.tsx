import type { ComponentProps, ReactNode } from "react";

/** A tick box or a round button with its text. The whole line can be pressed. */
export function Choice({ children, ...props }: ComponentProps<"input"> & { children: ReactNode }) {
  return (
    <label className="flex min-h-11.5 cursor-pointer items-center gap-3 font-[560]">
      <input {...props} />
      <span className="min-w-0 break-words">{children}</span>
    </label>
  );
}
