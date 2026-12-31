const paths = {
  home: "M3.5 10.5 12 4l8.5 6.5V20h-6v-5.5h-5V20h-6z",
  jobs: "M3.5 8h17v11.5h-17zM9 8V4.5h6V8M3.5 13h17",
  daily: "M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 7.5V12l3 2",
  cvs: "M6 3.5h8l4 4v13H6zM14 3.5v4h4M9 12h6M9 16h6",
  settings: "M4 7.5h9M17 7.5h3M4 16.5h3M11 16.5h9M15 5.5v4M9 14.5v4",
  system: "M4 5h16v11H4zM9 20h6M12 16v4",
  light: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M18.7 5.3l-1.4 1.4M6.7 17.3l-1.4 1.4",
  dark: "M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z",
  logout: "M14 4.5H5v15h9M10 12h10M16.5 8.5 20 12l-3.5 3.5",
};

export function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true" className="shrink-0">
      <path d={paths[name]} />
    </svg>
  );
}
