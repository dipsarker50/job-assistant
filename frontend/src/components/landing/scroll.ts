import type { World } from "./world";

/** The text colour of the top bar and the background, for each chapter. */
const INK = ["light", "dark", "light", "dark", "dark", "light"] as const;
const BACKGROUND = ["#1546f0", "#e8eefc", "#0b1433", "#e8eefc", "#a9bdff", "#1546f0"];
/** How far between two chapters the background changes. */
const CHANGE = [0.52, 0.5, 0.55, 0.5, 0.54];

export const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));
export const smooth = (from: number, to: number, value: number) => {
  const t = clamp((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};

function canShow3D() {
  const { hardwareConcurrency = 4, deviceMemory = 4 } = navigator as Navigator & { deviceMemory?: number };
  return !matchMedia("(prefers-reduced-motion: reduce)").matches && hardwareConcurrency > 2 && deviceMemory > 2;
}

/**
 * Turns the scroll position into one number, 0 to 5, that the text and the 3D scene follow.
 * Returns a function that stops and removes everything.
 */
export function followScroll(stage: HTMLElement) {
  const page = stage.parentElement!;
  const find = (selector: string) => page.querySelector<HTMLElement>(selector)!;
  const top = find(".top");
  const rest = find("#rest");
  const shot = find(".shot");
  const chapters = [...page.querySelectorAll<HTMLElement>(".chapter")];
  const copies = [...page.querySelectorAll<HTMLElement>(".copy")];
  const stop = new AbortController();
  const { signal } = stop;
  let world: World | undefined;
  let anchors: number[] = [];
  let starts: number[] = [];
  let restTop = 0;
  let shotTop = 0;
  let height = 1;

  // Reads the layout once. Doing this on every scroll would make the browser calculate the page again and again.
  const measure = () => {
    const y = scrollY;
    const topOf = (element: HTMLElement) => element.getBoundingClientRect().top + y;
    height = innerHeight;
    restTop = topOf(rest);
    shotTop = topOf(shot);
    starts = chapters.map(topOf);
    anchors = chapters.map((chapter, i) => {
      if (i === 0) return 0;
      if (i === chapters.length - 1) return restTop - height;
      return starts[i]! + (chapter.offsetHeight - height) / 2;
    });
  };

  const set = (element: HTMLElement, name: string, value: string) => {
    if (element.style.getPropertyValue(name) !== value) element.style.setProperty(name, value);
  };

  const update = () => {
    const y = scrollY;
    const past = y > restTop - 60;
    let chapter = 0;
    if (page.classList.contains("flat")) {
      chapter = Math.max(0, starts.findLastIndex((start) => start - y < 60));
    } else {
      let i = 0;
      while (i < anchors.length - 2 && y > anchors[i + 1]!) i++;
      const between = (y - anchors[i]!) / Math.max(1, anchors[i + 1]! - anchors[i]!);
      const t = clamp((between - 0.12) / 0.76); // The scene rests a little at each stop.
      chapter = t > CHANGE[i]! ? i + 1 : i;
      copies.forEach((copy, index) => {
        const opacity = 1 - smooth(0.05, 0.17, Math.abs(i + t - index));
        set(copy, "opacity", opacity.toFixed(3));
        set(copy, "visibility", opacity < 0.02 ? "hidden" : "visible");
      });
      set(stage, "background-color", BACKGROUND[chapter]!);
      world?.goTo(i + t, y >= restTop);
    }
    const ink = past ? "dark" : INK[chapter]!;
    if (top.dataset.ink !== ink) top.dataset.ink = ink;
    top.classList.toggle("solid", past);
    set(shot, "--tilt", clamp((shotTop - y - height * 0.25) / (height * 0.75)).toFixed(3));
  };

  const relayout = () => {
    measure();
    update();
  };
  const showFlat = () => {
    page.classList.add("flat");
    for (const copy of copies) copy.removeAttribute("style");
    world?.remove();
    world = undefined;
    relayout();
  };

  const resizes = new ResizeObserver(relayout);
  resizes.observe(page);
  addEventListener("scroll", update, { passive: true, signal });
  addEventListener("resize", relayout, { signal });
  addEventListener("pageshow", relayout, { signal });

  if (canShow3D()) {
    relayout();
    import("./world")
      .then(({ createWorld }) => createWorld(stage, signal, showFlat))
      .then((created) => {
        if (signal.aborted) return created.remove();
        world = created;
        update();
        world.show();
      })
      .catch((error: unknown) => {
        if (signal.aborted) return;
        console.info("The 3D story is off:", error instanceof Error ? error.message : error);
        showFlat();
      });
  } else {
    showFlat();
  }

  return () => {
    stop.abort();
    resizes.disconnect();
    world?.remove();
  };
}
