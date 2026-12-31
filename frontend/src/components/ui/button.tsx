import type { ComponentProps } from "react";

const styles = {
  primary: "bg-action text-on-action hover:bg-action-hover",
  secondary: "border border-edge bg-surface hover:bg-sunken",
  danger: "border border-danger bg-surface text-danger hover:bg-danger hover:text-surface",
};

type Props = ComponentProps<"button"> & { variant?: keyof typeof styles };

export function Button({ variant = "primary", className = "", ...props }: Props) {
  return (
    <button
      className={`press min-h-11 shrink-0 whitespace-nowrap rounded-control px-4 text-[0.9375rem] font-semibold disabled:cursor-not-allowed disabled:opacity-60 ${styles[variant]} ${className}`}
      {...props}
    />
  );
}
