import "server-only";
import { requireViewer } from "@/lib/auth/viewer";
import { todayInIndia } from "@/lib/dates";
import { REMINDER_COLUMNS } from "@/lib/reminders/data";
import { SERVICE_COLUMNS } from "@/lib/service/data";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "./validation";
import { warrantyStatus, type WarrantyStatus } from "./warranty";

const IMAGE_LINK_SECONDS = 60 * 60;
/** A technician's record counts only once the household has approved it. */
export const COUNTED_RECORDS = ["not_required", "approved"];

export type AssetSummary = {
  id: string;
  name: string;
  brand: string;
  modelNumber: string | null;
  serialNumber: string | null;
  category: { slug: string; name: string };
  warranty: WarrantyStatus;
  purchaseDate: string | null;
  lastServiceDate: string | null;
  /** The nearest open maintenance reminder. */
  nextDueDate: string | null;
  createdAt: string;
  imageUrl: string | null;
};

/** Short-lived links to private photos. A photo that can't be signed is simply not shown. */
async function signImages(paths: string[]) {
  if (paths.length === 0) return new Map<string, string>();
  const supabase = await createClient();
  const { data, error } = await supabase.storage.from("asset-images").createSignedUrls(paths, IMAGE_LINK_SECONDS);
  if (error) console.error("Photo links could not be made", error.message);
  return new Map((data ?? []).flatMap((item) => (item.path && item.signedUrl ? [[item.path, item.signedUrl] as const] : [])));
}

/** Every asset in the household, newest first. */
export async function listAssets({ photos = true } = {}): Promise<AssetSummary[]> {
  const { household } = await requireViewer();
  const supabase = await createClient();
  const rows = await fetchAll((from, to) =>
    supabase
      .from("assets")
      .select(`id, name, brand, model_number, serial_number, purchase_date, image_path, created_at,
        category:asset_categories!inner(slug, name), warranties(end_date), service_records(service_date), maintenance_reminders(due_date)`)
      .eq("household_id", household.id)
      .in("service_records.approval_status", COUNTED_RECORDS)
      .order("service_date", { referencedTable: "service_records", ascending: false })
      .limit(1, { referencedTable: "service_records" })
      .eq("maintenance_reminders.kind", "maintenance")
      .is("maintenance_reminders.completed_at", null)
      .order("due_date", { referencedTable: "maintenance_reminders" })
      .limit(1, { referencedTable: "maintenance_reminders" })
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, to),
  );
  const images = await signImages(!photos ? [] : rows.flatMap((row) => row.image_path ?? []));
  const today = todayInIndia();
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    brand: row.brand,
    modelNumber: row.model_number,
    serialNumber: row.serial_number,
    category: row.category,
    warranty: warrantyStatus(row.warranties, today),
    purchaseDate: row.purchase_date,
    lastServiceDate: row.service_records[0]?.service_date ?? null,
    nextDueDate: row.maintenance_reminders[0]?.due_date ?? null,
    createdAt: row.created_at,
    imageUrl: (row.image_path && images.get(row.image_path)) || null,
  }));
}

/** One asset with everything saved about it, or null if this household has no such asset. */
export async function getAsset(id: string) {
  const { household } = await requireViewer();
  if (!isUuid(id)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("assets")
    .select(`*, category:asset_categories!inner(id, slug, name),
      warranties(id, warranty_type, provider, start_date, end_date, coverage_notes, notify_days_before, created_at),
      documents(id, kind, file_name, size_bytes, created_at, warranty_id, invoice_number),
      service_records(${SERVICE_COLUMNS}),
      maintenance_reminders(${REMINDER_COLUMNS})`)
    .eq("id", id)
    .eq("household_id", household.id)
    .eq("maintenance_reminders.kind", "maintenance")
    .order("created_at", { referencedTable: "warranties" })
    .order("created_at", { referencedTable: "documents", ascending: false })
    .order("service_date", { referencedTable: "service_records" })
    .order("due_date", { referencedTable: "maintenance_reminders" })
    .maybeSingle();
  if (error) throw new Error(`Asset could not load: ${error.code}`);
  if (!data) return null;
  const images = await signImages(data.image_path ? [data.image_path] : []);
  return {
    ...data,
    imageUrl: (data.image_path && images.get(data.image_path)) || null,
    warrantyStatus: warrantyStatus(data.warranties, todayInIndia()),
  };
}

export type AssetDetail = NonNullable<Awaited<ReturnType<typeof getAsset>>>;

/** Just enough to choose an asset from a list. */
export async function listAssetNames() {
  const { household } = await requireViewer();
  const supabase = await createClient();
  return fetchAll((from, to) =>
    supabase.from("assets").select("id, name").eq("household_id", household.id).order("name").order("id").range(from, to),
  );
}

export type AssetName = Awaited<ReturnType<typeof listAssetNames>>[number];

export async function listCategories() {
  const supabase = await createClient();
  const { data, error } = await supabase.from("asset_categories").select("id, slug, name").order("sort_order");
  if (error) throw new Error(`Categories could not load: ${error.code}`);
  return data;
}

export type Category = Awaited<ReturnType<typeof listCategories>>[number];
