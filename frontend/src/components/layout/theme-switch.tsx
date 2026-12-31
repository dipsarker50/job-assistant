"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/icon";
import { Thumb } from "@/components/ui/thumb";
import type { Theme } from "@/lib/theme";

const themes = [
  { id: "system", name: "Same as my device" },
  { id: "light", name: "Light" },
  { id: "dark", name: "Dark" },
] as const;

/** After fast clicks, only the last fade may end the fading state. */
let latest: ViewTransition | null = null;

export function ThemeSwitch({ initial }: { initial: Theme }) {
  const [theme, setTheme] = useState(initial);

  function choose(next: Theme) {
    setTheme(next);
    const page = document.documentElement;
    const apply = () => {
      if (next === "system") delete page.dataset.theme;
      else page.dataset.theme = next;
    };
    // The old colours fade into the new ones, where the browser can do that.
    if (document.startViewTransition) {
      page.dataset.fading = "";
      const fade = document.startViewTransition(apply);
      latest = fade;
      void fade.finished.finally(() => {
        if (latest === fade) delete page.dataset.fading;
      });
    } else apply();
    document.cookie = `theme=${next}; path=/; max-age=31536000; samesite=lax`;
  }

  return (
    <div role="group" aria-label="Colours" className="relative flex w-fit">
      <Thumb active={theme} />
      {themes.map(({ id, name }) => (
        <button key={id} type="button" title={name} aria-label={name} aria-pressed={theme === id} className="choice w-9 justify-center px-0" onClick={() => choose(id)}>
          <Icon name={id} />
        </button>
      ))}
    </div>
  );
}
