const paths = {
  home: "M4 11l8-7 8 7v9h-5v-6H9v6H4z",
  jobs: "M4 8h16v11H4zM9 8V5h6v3M4 13h16",
  daily: "M12 7v5l3 2M12 3a9 9 0 100 18 9 9 0 000-18z",
  cvs: "M12 4a4 4 0 100 8 4 4 0 000-8zM4 21c0-4 3.5-6 8-6s8 2 8 6",
  settings: "M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4",
  check: "M5 12.5l4.5 4.5L19 7",
  cross: "M7 7l10 10M17 7L7 17",
  back: "M15 5l-7 7 7 7",
  arrow: "M5 12h14M13 6l6 6-6 6",
  down: "M6 9l6 6 6-6",
  info: "M12 3a9 9 0 100 18 9 9 0 000-18zM12 8v5M12 16.2v.1",
  busy: "M12 3a9 9 0 109 9",
};

type Props = { name: keyof typeof paths; size?: number; className?: string };

export function Icon({ name, size = 22, className = "" }: Props) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden="true"
      className={`shrink-0 ${name === "busy" ? "animate-spin" : ""} ${className}`}
    >
      <path d={paths[name]} />
    </svg>
  );
}
