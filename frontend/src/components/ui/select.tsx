"use client";

import type { ComponentProps } from "react";
import { FieldFrame, useFieldFrame } from "@/components/ui/field-frame";
import { Icon } from "@/components/ui/icon";

type Props = ComponentProps<"select"> & { label: string; hideLabel?: boolean };

export function Select({ label, hideLabel, className = "", ...props }: Props) {
  const { frame, control } = useFieldFrame();
  return (
    <FieldFrame label={label} hideLabel={hideLabel} {...frame}>
      <span className="relative block">
        <select {...control} className={`control cursor-pointer appearance-none pr-10 text-ellipsis ${className}`} {...props} />
        <Icon name="down" size={20} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2" />
      </span>
    </FieldFrame>
  );
}
