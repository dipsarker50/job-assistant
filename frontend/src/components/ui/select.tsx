import { type ComponentProps, useId } from "react";

type Props = ComponentProps<"select"> & { label: string };

export function Select({ label, ...props }: Props) {
  const id = useId();
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <select
        id={id}
        className="min-h-10 w-full rounded-md border border-line bg-surface px-3 text-base focus:outline-2 focus:outline-brand"
        {...props}
      />
    </div>
  );
}
