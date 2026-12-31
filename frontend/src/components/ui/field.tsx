"use client";

import type { ComponentProps } from "react";
import { FieldFrame, useFieldFrame } from "@/components/ui/field-frame";

type Props = ComponentProps<"input"> & { label: string; hint?: string };

export function Field({ label, hint, className = "", ...props }: Props) {
  const { frame, control } = useFieldFrame(hint);
  return (
    <FieldFrame label={label} {...frame}>
      <input
        {...control}
        className={`control file:mr-3 file:h-12 file:cursor-pointer file:font-[660] file:text-accent ${className}`}
        {...props}
      />
    </FieldFrame>
  );
}
