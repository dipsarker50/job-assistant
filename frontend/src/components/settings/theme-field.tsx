"use client";

import { useState } from "react";
import { Select } from "@/components/ui/select";
import type { Theme } from "@/lib/theme";

/** After fast changes, only the last fade may end the fading state. */
let latest: ViewTransition | null = null;

/** Changes the colours at once and remembers the choice in a cookie. */
export function ThemeField({ initial }: { initial: Theme }) {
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
    <Select label="Theme" value={theme} onChange={(event) => choose(event.target.value as Theme)}>
      <option value="system">Same as my device</option>
      <option value="light">Light</option>
      <option value="dark">Dark</option>
    </Select>
  );
}
