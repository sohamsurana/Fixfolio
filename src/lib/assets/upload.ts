import { createClient } from "@/lib/supabase/client";
import { BILL_MAX_BYTES, BILL_TYPES, newFilePath, PHOTO_MAX_BYTES, PHOTO_TYPES, type Bucket } from "./files";

const PHOTO_MAX_EDGE = 1280;

export type FileProblem = "photo_type" | "photo_unreadable" | "photo_size" | "bill_type" | "bill_size";

export function checkBill(file: File): FileProblem | null {
  if (!Object.hasOwn(BILL_TYPES, file.type)) return "bill_type";
  return file.size > BILL_MAX_BYTES || file.size === 0 ? "bill_size" : null;
}

/** Some phone cameras save photos above the size limit. Those are made smaller, still sharp enough to read. */
export async function shrinkBill(file: File): Promise<File> {
  if (file.size <= BILL_MAX_BYTES || !file.type.startsWith("image/")) return file;
  try {
    const image = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, Math.sqrt(12_500_000 / (image.width * image.height)));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.imageSmoothingQuality = "high";
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    image.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
    return blob ? new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : file;
  } catch {
    return file;
  }
}

/**
 * Makes a phone photo small enough for a slow connection. Drawing it again also
 * drops hidden data such as the place where it was taken.
 */
export async function preparePhoto(file: File): Promise<Blob | FileProblem> {
  if (!Object.hasOwn(PHOTO_TYPES, file.type)) return "photo_type";
  try {
    const image = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, PHOTO_MAX_EDGE / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext("2d");
    if (!context) return "photo_unreadable";
    // JPEG has no transparency, so see-through areas become white and not black.
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    image.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82));
    if (!blob) return "photo_unreadable";
    return blob.size > PHOTO_MAX_BYTES ? "photo_size" : blob;
  } catch {
    return "photo_unreadable";
  }
}

/** Sends a file straight to private storage. Returns its path, or null if it did not arrive. */
export async function uploadFile(bucket: Bucket, householdId: string, file: Blob): Promise<string | null> {
  const path = newFilePath(bucket, householdId, file.type);
  const { error } = await createClient().storage.from(bucket).upload(path, file, { contentType: file.type });
  return error ? null : path;
}

/** Clears up a file that was uploaded and then swapped for another before saving. */
export async function discardUpload(bucket: Bucket, path: string) {
  await createClient().storage.from(bucket).remove([path]);
}
