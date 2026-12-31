"use client";

import { useLayoutEffect, useRef } from "react";

/**
 * The filled shape behind the chosen item. Put it first in a positioned row or column of `choice` items.
 * It glides to the next item, and changes course if another one is chosen on the way.
 */
export function Thumb({ active }: { active: string }) {
  const ref = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const thumb = ref.current!;
    const row = thumb.parentElement!;
    const place = () => {
      const item = row.querySelector<HTMLElement>(
        ':scope > :is([aria-current="page"], [aria-selected="true"], [aria-pressed="true"])',
      );
      thumb.style.opacity = item ? "1" : "0";
      if (!item) return;
      thumb.style.translate = `${item.offsetLeft}px ${item.offsetTop}px`;
      thumb.style.width = `${item.offsetWidth}px`;
      thumb.style.height = `${item.offsetHeight}px`;
    };
    place();
    row.dataset.thumb = "";
    // The first position is not a movement.
    const frame = requestAnimationFrame(() => (thumb.dataset.ready = ""));
    const resize = new ResizeObserver(place);
    for (const item of row.children) if (item !== thumb) resize.observe(item);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
    };
  }, [active]);

  return <span ref={ref} aria-hidden="true" className="thumb" />;
}
