import { sendToBackend } from "@/lib/api";

const MAX_BYTES = 1_000_000;
const FIRST_SIDE = 1200;

/** How a photo is named to the user. The path in the code may be empty or a command. */
export const photoLabel = (index: number, total: number) => (total > 1 ? `Photo ${index + 1}` : "Photo");

/** Uploads a photo. The backend writes its path into the LaTeX code. */
export async function uploadPhoto(cvId: string, index: number, file: File): Promise<void> {
  await sendToBackend("PUT", `/cvs/${cvId}/photos/${index + 1}`, await preparePhoto(file));
}

/**
 * Saves a photo again in a smaller size.
 * This also removes hidden data that phones add, such as the place of the photo.
 */
async function preparePhoto(file: File): Promise<File> {
  const type = file.type === "image/png" ? "image/png" : "image/jpeg";
  const image = await createImageBitmap(file).catch(() => {
    throw new Error(`${file.name} is not a photo this browser can open. Use a JPG or PNG.`);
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
    if (blob && blob.size <= MAX_BYTES) return new File([blob], file.name, { type });
  }
  throw new Error(`${file.name} is too large. Choose a smaller photo.`);
}
