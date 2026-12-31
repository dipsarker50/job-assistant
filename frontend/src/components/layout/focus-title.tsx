"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/** After a page change, moves the focus to the page title, so that screen readers read the new page. */
export function FocusTitle() {
  const path = usePathname();
  const previous = useRef(path);
  useEffect(() => {
    if (previous.current === path) return;
    previous.current = path;
    const title = document.querySelector("h1");
    title?.setAttribute("tabindex", "-1");
    title?.focus({ preventScroll: true });
  }, [path]);
  return null;
}
