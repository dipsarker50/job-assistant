import type { Cv } from "@/types";

const MAX_BYTES = 1_000_000;
const FIRST_SIDE = 1200;
const USED = /\\(?:includegraphics|photo)\*?\s*(?:\[[^\]]*\]\s*){0,2}\{([^{}]+)\}/g;
const NAME = /^[A-Za-z0-9_][A-Za-z0-9_ .-]{0,99}$/;

/** The photo of a CV with one of our designs. */
export const PHOTO = "photo.jpg";

/** The pictures that LaTeX code asks for, without their folder. The ending may be missing. */
export function usedPictures(source: string): string[] {
  const code = source.replace(/(?<!\\)%.*/g, "");
  const names = [...code.matchAll(USED)].map((match) => match[1]!.trim().split("/").pop()!);
  return [...new Set(names)].filter((name) => NAME.test(name) && (/\.(png|jpe?g)$/i.test(name) || !/\.\w{2,4}$/.test(name)));
}

/** Whether a saved picture is the one the code asks for. */
export const isPicture = (saved: string, used: string) =>
  saved === used || saved.replace(/\.(png|jpe?g)$/i, "") === used;

export const picturesOf = (cv: Cv) => cv.files.filter((file) => file.kind === "picture");

/**
 * Saves a picture again in a smaller size, under the name the CV uses.
 * This also removes hidden data that phones add, such as the place of the photo.
 */
export async function preparePicture(file: File, used: string): Promise<File> {
  const name = /\.(png|jpe?g)$/i.test(used) ? used : `${used}.${file.type === "image/png" ? "png" : "jpg"}`;
  const type = /\.png$/i.test(name) ? "image/png" : "image/jpeg";
  const image = await createImageBitmap(file).catch(() => {
    throw new Error(`${file.name} is not a picture this browser can open. Use a JPG or PNG.`);
  });
  for (let side = FIRST_SIDE; side >= 150; side /= 2) {
    const scale = Math.min(1, side / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext("2d")!;
    if (type === "image/jpeg") {
      // JPG has no see-through parts. Without this they turn black.
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
    }
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.88));
    if (blob && blob.size <= MAX_BYTES) return new File([blob], name, { type });
  }
  throw new Error(`${file.name} is too large. Choose a smaller picture.`);
}
