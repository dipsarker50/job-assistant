import { hideComments, readArguments } from "./scan.js";

type Range = { start: number; end: number };

/** A picture that the code asks for. `places` are the paths to replace: one picture can be used twice. */
export type Photo = { path: string; places: Range[] };

const COMMAND = /\\(includegraphics|photo[LR]?)(?![A-Za-z@])\*?/g;
const LENGTH = /^\s*[\d.]+\s*(?:cm|mm|in|pt|em|ex|bp|\\[a-z]+)\s*$/;

/** Finds \includegraphics, \photo, \photoL and \photoR, whatever path they have now. */
export function findPhotos(source: string): Photo[] {
  const text = hideComments(source);
  const photos = new Map<string, Photo>();
  for (const match of text.matchAll(COMMAND)) {
    const [first, second] = readArguments(text, match.index + match[0].length, 2);
    // Some designs want the size first: \photoR{2.8cm}{me.jpg}
    const path = match[1] !== "includegraphics" && first && LENGTH.test(first.text) ? second : first;
    // "#1" stands for the path in a command the user made. The real path is where it is used.
    if (!path || path.text.includes("#")) continue;
    const key = path.text.trim();
    const photo = photos.get(key) ?? { path: key, places: [] };
    photo.places.push({ start: path.start, end: path.end });
    photos.set(key, photo);
  }
  return [...photos.values()];
}

/** Writes a new path into the code. Sizes and other options stay as they are. */
export function setPhotoPath(source: string, photo: Photo, path: string): string {
  return photo.places
    .toSorted((a, b) => b.start - a.start)
    .reduce((text, { start, end }) => text.slice(0, start) + path + text.slice(end), source);
}

/** A file name for a new photo that no other photo in the code uses. */
export function photoName(photos: Photo[], photo: Photo, extension: "jpg" | "png"): string {
  const taken = new Set(photos.filter((other) => other !== photo).map(({ path }) => path.replace(/\.\w+$/, "")));
  let number = 1;
  while (taken.has(`photo-${number}`)) number++;
  return `photo-${number}.${extension}`;
}
