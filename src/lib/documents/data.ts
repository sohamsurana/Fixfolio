import "server-only";
import { isUuid } from "@/lib/assets/validation";
import { requireViewer } from "@/lib/auth/viewer";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { createClient } from "@/lib/supabase/server";

const DOCUMENT_COLUMNS = "id, kind, file_name, mime_type, size_bytes, created_at, asset_id, warranty_id, invoice_number, tax_amount";

/** Every document in the household, newest first. */
export async function listDocuments() {
  const { household } = await requireViewer();
  const supabase = await createClient();
  return fetchAll((from, to) =>
    supabase
      .from("documents")
      .select(`${DOCUMENT_COLUMNS}, asset:assets(id, name)`)
      .eq("household_id", household.id)
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, to),
  );
}

export type DocumentRow = Awaited<ReturnType<typeof listDocuments>>[number];

export async function getDocument(id: string) {
  const { household } = await requireViewer();
  if (!isUuid(id)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("documents").select(DOCUMENT_COLUMNS).eq("id", id).eq("household_id", household.id).maybeSingle();
  if (error) throw new Error(`Document could not load: ${error.code}`);
  return data;
}
