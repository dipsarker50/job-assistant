/** The app's logo and name. The blue follows light and dark mode. `compact` shows no name on very small phones. */
export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-3 font-display text-name tracking-[-0.02em] whitespace-nowrap max-[22rem]:gap-2 max-[22rem]:text-body">
      <svg aria-hidden="true" viewBox="4 4 56 56" className="size-9 shrink-0 max-[22rem]:size-8">
        <rect x="4" y="4" width="56" height="56" rx="16" className="fill-accent-fill" />
        <path
          d="M37.5 27v13a9 9 0 0 1-9 9H25"
          fill="none"
          strokeWidth="8.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="stroke-white"
        />
        <circle cx="37.5" cy="15.5" r="5.2" className="fill-pop" />
      </svg>
      <span className={compact ? "max-[22rem]:sr-only" : undefined}>Job Assistant</span>
    </span>
  );
}
