"use server";

import { revalidatePath } from "next/cache";
import { findDocument, removeFiles } from "@/lib/assets/storage";
import { isUuid } from "@/lib/assets/validation";
import { requireViewer } from "@/lib/auth/viewer";
import { checkDocument, documentFields, type DocumentInput, type DocumentProblems } from "@/lib/documents/validation";
import { readFields } from "@/lib/forms/checks";
import { createClient } from "@/lib/supabase/server";

export type DocumentResult = { ok: true } | { ok: false; problems?: DocumentProblems };

export async function addDocument(rawInput: DocumentInput, path: string): Promise<DocumentResult> {
  const { household } = await requireViewer();
  const checked = checkDocument(readFields(rawInput, documentFields));
  if (!checked.ok) return checked;
  const supabase = await createClient();
  const file = await findDocument(supabase, household.id, { path, name: checked.document.file_name });
  if (!file) return { ok: false };
  const { error } = await supabase.from("documents").insert({ ...checked.document, ...file, household_id: household.id });
  if (error) {
    console.error("Document not saved", error.code);
    return { ok: false };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function updateDocument(id: string, rawInput: DocumentInput): Promise<DocumentResult> {
  const { household } = await requireViewer();
  if (!isUuid(id)) return { ok: false };
  const checked = checkDocument(readFields(rawInput, documentFields));
  if (!checked.ok) return checked;
  const supabase = await createClient();
  const { data: before } = await supabase
    .from("documents").select("asset_id").eq("id", id).eq("household_id", household.id).maybeSingle();
  if (!before) return { ok: false };
  // Moving a paper to another asset takes it off the old one's service record.
  const moved = before.asset_id !== checked.document.asset_id;
  const { data, error } = await supabase
    .from("documents").update(moved ? { ...checked.document, service_record_id: null } : checked.document)
    .eq("id", id).eq("household_id", household.id).select("id");
  if (error || data.length === 0) {
    console.error("Document not updated", error?.code);
    return { ok: false };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deleteDocument(id: string): Promise<{ ok: boolean }> {
  const { household } = await requireViewer();
  if (!isUuid(id)) return { ok: false };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("documents").delete().eq("id", id).eq("household_id", household.id).select("storage_path");
  if (error || data.length === 0) return { ok: false };
  await removeFiles(supabase, "documents", data.map((row) => row.storage_path));
  revalidatePath("/", "layout");
  return { ok: true };
}
