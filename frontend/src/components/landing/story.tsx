"use client";

import { useEffect, useRef } from "react";
import { followScroll } from "./scroll";

/** The 3D scene behind the text. Without it, the page shows the same story on plain colours. */
export function Story() {
  const stage = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!stage.current) return;
    return followScroll(stage.current);
  }, []);
  return <div ref={stage} id="stage" aria-hidden="true" />;
}
