import "server-only";
import type { createClient } from "@/lib/supabase/server";
import { cleanFileName, isOwnFilePath, type Bucket } from "./files";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Asks storage what was really uploaded, instead of trusting the browser's description of it. */
export async function findUpload(supabase: Supabase, bucket: Bucket, householdId: string, path: unknown) {
  if (!isOwnFilePath(bucket, householdId, path)) return null;
  const { data, error } = await supabase.storage.from(bucket).info(path);
  if (error || !data?.size || !data.contentType) return null;
  return { path, size: data.size, type: data.contentType };
}

/** A paper that the browser has just uploaded, as a row for the documents table. */
export async function findDocument(supabase: Supabase, householdId: string, raw: unknown) {
  const { path, name } = (typeof raw === "object" && raw !== null ? raw : {}) as { path?: unknown; name?: unknown };
  const upload = await findUpload(supabase, "documents", householdId, path);
  return upload && {
    file_name: cleanFileName(typeof name === "string" ? name : ""),
    storage_path: upload.path,
    mime_type: upload.type,
    size_bytes: upload.size,
  };
}

/** Files left behind cost space but expose nothing, so a failure here is logged and not shown. */
export async function removeFiles(supabase: Supabase, bucket: Bucket, paths: string[]) {
  if (paths.length === 0) return;
  const { error } = await supabase.storage.from(bucket).remove(paths);
  if (error) console.error(`Files could not be removed from ${bucket}`, error.message);
}

/** Deletes every file of a household, including uploads that never became a document. False if any may be left. */
export async function removeHouseholdFiles(supabase: Supabase, householdId: string) {
  for (const bucket of ["documents", "asset-images"] as const) {
    const files = supabase.storage.from(bucket);
    for (;;) {
      const { data, error } = await files.list(householdId, { limit: 100 });
      if (error) return false;
      if (data.length === 0) break;
      const removed = await files.remove(data.map(({ name }) => `${householdId}/${name}`));
      // Nothing removed means that asking again would never end.
      if (removed.error || removed.data.length === 0) return false;
    }
  }
  return true;
}
