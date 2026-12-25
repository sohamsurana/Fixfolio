/** File rules shared by the browser, which checks before uploading, and the server, which checks again. */
export const PHOTO_TYPES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as const;
export const BILL_TYPES = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png" } as const;
export const PHOTO_MAX_BYTES = 5 * 1024 * 1024;
export const BILL_MAX_BYTES = 10 * 1024 * 1024;

export type Bucket = "asset-images" | "documents";

const extensions: Record<Bucket, Record<string, string>> = { "asset-images": PHOTO_TYPES, documents: BILL_TYPES };

/** "<household>/<random id>.jpg". The name people gave the file is never part of the address. */
export function newFilePath(bucket: Bucket, householdId: string, mimeType: string) {
  return `${householdId}/${crypto.randomUUID()}.${extensions[bucket][mimeType]}`;
}

/** True only for an address that newFilePath could have made for this household. */
export function isOwnFilePath(bucket: Bucket, householdId: string, path: unknown): path is string {
  if (typeof path !== "string") return false;
  const [folder, file, ...rest] = path.split("/");
  const allowed = Object.values(extensions[bucket]).join("|");
  return rest.length === 0 && folder === householdId && new RegExp(`^[0-9a-f-]{36}\\.(${allowed})$`).test(file ?? "");
}

/** Keeps a file name readable and within the database's limit. */
export function cleanFileName(name: string) {
  const cleaned = name.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069/\\]/g, " ").trim();
  return cleaned.length > 255 ? `${cleaned.slice(0, 200)}…${cleaned.slice(-20)}` : cleaned || "Bill";
}

export function formatFileSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
