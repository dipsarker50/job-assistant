"use client";

import type { ComponentProps } from "react";
import { FieldFrame, useFieldFrame } from "@/components/ui/field-frame";

type Props = ComponentProps<"textarea"> & { label: string; hint?: string; hideLabel?: boolean };

export function TextArea({ label, hint, hideLabel, className = "", ...props }: Props) {
  const { frame, control } = useFieldFrame(hint);
  return (
    <FieldFrame label={label} hideLabel={hideLabel} {...frame}>
      <textarea {...control} className={`control resize-y py-3 leading-normal ${className}`} {...props} />
    </FieldFrame>
  );
}
