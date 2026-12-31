"use client";

import { useEffect, useState } from "react";

const items = {
  keys: "API keys",
  model: "AI model",
  backup: "Backup AI",
  alerts: "Job alerts",
  preferences: "Preferences",
  "two-step": "Two-step login",
  password: "Password",
  delete: "Delete account",
};

/** Links to the parts of the page. Marks the one on the screen. */
export function SettingsMenu() {
  const [current, setCurrent] = useState("keys");

  useEffect(() => {
    const sections = Object.keys(items).map((id) => document.getElementById(id)!);
    /** After a click, the clicked one stays marked, also when it cannot reach the top. */
    let clicked = false;
    const update = () => {
      if (clicked) return;
      const passed = sections.filter((section) => section.getBoundingClientRect().top < innerHeight * 0.3);
      setCurrent((passed.at(-1) ?? sections[0]!).id);
    };
    const follow = () => {
      const id = location.hash.slice(1);
      if (!(id in items)) return;
      clicked = true;
      setCurrent(id);
    };
    const free = () => {
      clicked = false;
    };
    update();
    follow();
    addEventListener("scroll", update, { passive: true });
    addEventListener("hashchange", follow);
    addEventListener("wheel", free, { passive: true });
    addEventListener("touchmove", free, { passive: true });
    addEventListener("keydown", free);
    return () => {
      removeEventListener("scroll", update);
      removeEventListener("hashchange", follow);
      removeEventListener("wheel", free);
      removeEventListener("touchmove", free);
      removeEventListener("keydown", free);
    };
  }, []);

  return (
    <nav
      aria-label="Settings"
      className="flex gap-0.5 self-start max-wide:-mx-4 max-wide:overflow-x-auto max-wide:px-4 max-wide:[scrollbar-width:none] wide:sticky wide:top-4 wide:grid"
    >
      {Object.entries(items).map(([id, name]) => (
        <a
          key={id}
          href={`#${id}`}
          aria-current={id === current ? "true" : undefined}
          className={`press flex min-h-11.5 shrink-0 items-center rounded-pill px-4 font-[610] ${id === current ? "bg-card" : "hover:bg-card/60"}`}
        >
          {name}
        </a>
      ))}
    </nav>
  );
}
