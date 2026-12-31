"use server";

import { revalidatePath } from "next/cache";
import { getMessages } from "@/i18n";
import { getAsset } from "@/lib/assets/data";
import { assetToInput } from "@/lib/assets/input";
import { findDocument, findUpload, removeFiles } from "@/lib/assets/storage";
import { assetFields, checkAsset, isUuid, type AssetInput, type AssetProblems, type WarrantyDates } from "@/lib/assets/validation";
import { requireViewer } from "@/lib/auth/viewer";
import { todayInIndia } from "@/lib/dates";
import { readFields } from "@/lib/forms/checks";
import { billFields, checkBillDetails, type BillField } from "@/lib/documents/validation";
import { intervalAlerts, serviceDueDate, type ServiceInterval } from "@/lib/reminders/interval";
import { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

export type AssetFiles = {
  /** A path that was just uploaded, null to remove the photo, or undefined to leave it alone. */
  photo?: string | null;
  /** A bill that was just uploaded, with its number and tax if it was scanned. */
  bill?: { path: string; name: string } & Partial<Record<BillField, string>>;
  /** True when the warranty dates were read from the bill and not typed in. */
  warrantyFromBill?: boolean;
};
export type SaveResult = { ok: true; id: string } | { ok: false; problems?: AssetProblems };

async function checkFiles(supabase: Supabase, householdId: string, raw: unknown) {
  const files = (typeof raw === "object" && raw !== null ? raw : {}) as { photo?: unknown; bill?: unknown; warrantyFromBill?: unknown };
  const details = checkBillDetails(readFields(files.bill, billFields));
  const wantsPhoto = files.photo !== undefined && files.photo !== null;
  const [photo, bill] = await Promise.all([
    wantsPhoto ? findUpload(supabase, "asset-images", householdId, files.photo) : null,
    files.bill ? findDocument(supabase, householdId, files.bill) : null,
  ]);
  if ((wantsPhoto && !photo) || (files.bill && !bill) || !details.ok) return null;
  return { photo: files.photo === undefined ? undefined : photo?.path ?? null, bill: bill && { ...bill, ...details.details }, warrantySource: files.warrantyFromBill === true ? "document" : "entered" };
}

type Bill = NonNullable<NonNullable<Awaited<ReturnType<typeof checkFiles>>>["bill"]>;

function saveBill(supabase: Supabase, householdId: string, assetId: string, bill: Bill) {
  return supabase.from("documents").insert({ household_id: householdId, asset_id: assetId, kind: "invoice", ...bill });
}

/** Keeps the one reminder that stands for the asset's service interval in step with the form. */
async function saveInterval(supabase: Supabase, asset: { householdId: string; id: string; purchaseDate: string | null; purchaseBefore: string | null }, interval: ServiceInterval | null) {
  const { data: saved, error } = await supabase
    .from("maintenance_reminders")
    .select("id, due_date, repeat_every, repeat_unit, last_done_on, completed_at")
    .eq("asset_id", asset.id).eq("is_service_interval", true).maybeSingle();
  if (error) return error;
  // One that was changed to stop repeating has no interval on the form, so an empty form says nothing about it.
  if (!interval) return saved?.repeat_every ? (await supabase.from("maintenance_reminders").delete().eq("id", saved.id)).error : null;
  const values = {
    repeat_every: interval.every, repeat_unit: interval.unit, last_done_on: interval.last, completed_at: null,
    due_date: serviceDueDate(interval, asset.purchaseDate, todayInIndia(), saved ? { ...saved, purchaseDate: asset.purchaseBefore } : undefined),
  };
  const alerts = { notify_days_before: intervalAlerts(interval) };
  if (!saved) {
    return (await supabase.from("maintenance_reminders").insert({
      ...values, ...alerts, household_id: asset.householdId, asset_id: asset.id, is_service_interval: true, title: getMessages().app.form.serviceTitle,
    })).error;
  }
  const sameLength = saved.repeat_every === interval.every && saved.repeat_unit === interval.unit;
  return (await supabase.from("maintenance_reminders").update(sameLength ? values : { ...values, ...alerts }).eq("id", saved.id)).error;
}

export async function createAsset(rawInput: AssetInput, rawFiles: AssetFiles): Promise<SaveResult> {
  const { household } = await requireViewer();
  const checked = checkAsset(readFields(rawInput, assetFields), todayInIndia());
  if (!checked.ok) return checked;
  const supabase = await createClient();
  const files = await checkFiles(supabase, household.id, rawFiles);
  if (!files) return { ok: false };

  const created = await supabase
    .from("assets")
    .insert({ ...checked.asset, household_id: household.id, image_path: files.photo ?? null })
    .select("id")
    .single();
  if (created.error) {
    console.error("Asset not created", created.error.code);
    return { ok: false };
  }
  const { id } = created.data;

  const { start_date, end_date } = checked.warranty;
  const purchaseDate = checked.asset.purchase_date;
  const [warranty, bill, interval] = await Promise.all([
    start_date || end_date
      ? supabase.from("warranties").insert({ household_id: household.id, asset_id: id, start_date, end_date, source: files.warrantySource })
      : null,
    files.bill ? saveBill(supabase, household.id, id, files.bill) : null,
    checked.service ? saveInterval(supabase, { householdId: household.id, id, purchaseDate, purchaseBefore: null }, checked.service) : null,
  ]);
  const error = warranty?.error ?? bill?.error ?? interval;
  if (error) {
    // All or nothing: a half-saved asset would come back as a duplicate on the next try.
    console.error("Asset details not saved", error.code);
    await supabase.from("assets").delete().eq("id", id);
    return { ok: false };
  }

  revalidatePath("/", "layout");
  return { ok: true, id };
}

async function saveWarranty(supabase: Supabase, householdId: string, assetId: string, dates: WarrantyDates & { source: string }) {
  // The form edits the first ordinary warranty. Extended ones are separate rows.
  const { data, error } = await supabase
    .from("warranties")
    .select("id, start_date, end_date")
    .eq("asset_id", assetId)
    .eq("warranty_type", "manufacturer")
    .order("created_at")
    .limit(1);
  if (error) return error;
  const current = data[0];
  if (!current) {
    if (!dates.start_date && !dates.end_date) return null;
    return (await supabase.from("warranties").insert({ household_id: householdId, asset_id: assetId, ...dates })).error;
  }
  if (current.start_date === dates.start_date && current.end_date === dates.end_date) return null;
  return (await supabase.from("warranties").update(dates).eq("id", current.id)).error;
}

export async function updateAsset(id: string, rawInput: AssetInput, rawFiles: AssetFiles): Promise<SaveResult> {
  const { household } = await requireViewer();
  if (!isUuid(id)) return { ok: false };
  const checked = checkAsset(readFields(rawInput, assetFields), todayInIndia());
  if (!checked.ok) return checked;
  const supabase = await createClient();
  const [files, before] = await Promise.all([
    checkFiles(supabase, household.id, rawFiles),
    supabase.from("assets").select("image_path, purchase_date").eq("id", id).eq("household_id", household.id).maybeSingle(),
  ]);
  if (!files || !before.data) return { ok: false };

  // If a step fails, saving the form again repeats the earlier ones safely.
  // The bill goes last because it is the only step that always adds a row.
  const updated = await supabase
    .from("assets")
    .update(files.photo === undefined ? checked.asset : { ...checked.asset, image_path: files.photo })
    .eq("id", id)
    .select("id");
  const error =
    updated.error ??
    (await saveWarranty(supabase, household.id, id, { ...checked.warranty, source: files.warrantySource })) ??
    (await saveInterval(supabase, { householdId: household.id, id, purchaseDate: checked.asset.purchase_date, purchaseBefore: before.data.purchase_date }, checked.service)) ??
    (files.bill ? (await saveBill(supabase, household.id, id, files.bill)).error : null);
  if (error || !updated.data?.length) {
    console.error("Asset not updated", error?.code);
    return { ok: false };
  }

  const oldPhoto = before.data.image_path;
  if (oldPhoto && files.photo !== undefined && files.photo !== oldPhoto) {
    await removeFiles(supabase, "asset-images", [oldPhoto]);
  }
  revalidatePath("/", "layout");
  return { ok: true, id };
}

/** What is saved about an asset, for checking a scanned bill against it. */
export async function loadAssetInput(id: string): Promise<AssetInput | null> {
  const asset = await getAsset(id);
  return asset && assetToInput(asset);
}

export async function deleteAsset(id: string): Promise<{ ok: boolean }> {
  const { household } = await requireViewer();
  if (!isUuid(id)) return { ok: false };
  const supabase = await createClient();
  const documents = await supabase.from("documents").select("storage_path").eq("asset_id", id).eq("household_id", household.id);
  if (documents.error) return { ok: false };
  const { data, error } = await supabase
    .from("assets").delete().eq("id", id).eq("household_id", household.id).select("image_path");
  if (error || data.length === 0) return { ok: false };
  await Promise.all([
    removeFiles(supabase, "asset-images", data.flatMap((row) => row.image_path ?? [])),
    removeFiles(supabase, "documents", documents.data.map((document) => document.storage_path)),
  ]);
  return { ok: true };
}
