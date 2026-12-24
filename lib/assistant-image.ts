// Images attached to "Ask FundLok" (backend docs/specs/admin/admin-assistant.md
// §6.13). Shrunk in the browser to what Claude can see anyway, so three of them
// fit in one request.

export const ASSISTANT_IMAGES_MAX = 3;
export const ASSISTANT_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

const MAX_EDGE = 2576;
// The backend takes 1.4M base64 characters an image.
const MAX_LENGTH = 1_300_000;

/** The image as a JPEG data URL. Rejects when the browser cannot read it. */
export async function shrinkImage(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) throw new Error("No canvas");
    let edge = Math.min(MAX_EDGE, Math.max(bitmap.width, bitmap.height));
    for (;;) {
      const scale = edge / Math.max(bitmap.width, bitmap.height);
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      context.fillStyle = "#fff"; // JPEG has no transparency
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const url = canvas.toDataURL("image/jpeg", 0.85);
      if (url.length <= MAX_LENGTH) return url;
      edge = Math.round(edge * 0.8);
    }
  } finally {
    bitmap.close();
  }
}
