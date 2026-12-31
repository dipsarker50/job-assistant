const variants = {
  /** The one main action of an area. */
  main: "bg-accent-fill text-white hover:brightness-112",
  dark: "bg-button text-on-button hover:bg-[color-mix(in_srgb,var(--color-button)_86%,var(--color-accent))]",
  outline: "ring-2 ring-field ring-inset hover:bg-ink/8",
  pop: "bg-pop text-on-pop hover:brightness-105",
  danger: "bg-bad text-card hover:brightness-112",
  /** Small actions, without a shape. */
  text: "text-accent hover:bg-ink/8",
  delete: "text-bad hover:bg-ink/8",
};
export type ButtonVariant = keyof typeof variants;

/** Also for links that look like a button. */
export function buttonStyle(variant: ButtonVariant = "main", className = "") {
  const small = variant === "text" || variant === "delete";
  return `press inline-flex min-h-12.5 shrink-0 items-center justify-center gap-2 rounded-pill text-body font-[670] whitespace-nowrap disabled:cursor-default disabled:opacity-65 aria-busy:cursor-progress ${small ? "px-3" : "px-6 max-[22rem]:px-4"} ${variants[variant]} ${className}`;
}
