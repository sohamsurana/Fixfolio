"use server";

import { revalidatePath } from "next/cache";
import { cleanFileName, isOwnFilePath, type Bucket } from "@/lib/assets/files";
import { assetFields, checkAsset, isUuid, type AssetInput, type AssetProblems, type WarrantyDates } from "@/lib/assets/validation";
import { requireViewer } from "@/lib/auth/viewer";
import { todayInIndia } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

export type AssetFiles = {
  /** A path that was just uploaded, null to remove the photo, or undefined to leave it alone. */
  photo?: string | null;
  /** A bill that was just uploaded. */
  bill?: { path: string; name: string };
};
export type SaveResult = { ok: true; id: string } | { ok: false; problems?: AssetProblems };

/** Arguments come from the browser, so nothing about their shape can be assumed. */
function readInput(raw: unknown): AssetInput {
  const source = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
  return Object.fromEntries(
    assetFields.map((field) => [field, typeof source[field] === "string" ? source[field] : ""]),
  ) as AssetInput;
}

/** Asks storage what was really uploaded, instead of trusting the browser's description of it. */
async function findUpload(supabase: Supabase, bucket: Bucket, householdId: string, path: unknown) {
  if (!isOwnFilePath(bucket, householdId, path)) return null;
  const { data, error } = await supabase.storage.from(bucket).info(path);
  if (error || !data?.size || !data.contentType) return null;
  return { path, size: data.size, type: data.contentType };
}

async function checkFiles(supabase: Supabase, householdId: string, raw: unknown) {
  const files = (typeof raw === "object" && raw !== null ? raw : {}) as { photo?: unknown; bill?: { path?: unknown; name?: unknown } };
  const wantsPhoto = files.photo !== undefined && files.photo !== null;
  const [photo, bill] = await Promise.all([
    wantsPhoto ? findUpload(supabase, "asset-images", householdId, files.photo) : null,
    files.bill ? findUpload(supabase, "documents", householdId, files.bill.path) : null,
  ]);
  if ((wantsPhoto && !photo) || (files.bill && !bill)) return null;
  return {
    photo: files.photo === undefined ? undefined : photo?.path ?? null,
    bill: bill && { ...bill, name: cleanFileName(typeof files.bill?.name === "string" ? files.bill.name : "") },
  };
}

type Bill = NonNullable<NonNullable<Awaited<ReturnType<typeof checkFiles>>>["bill"]>;

function saveBill(supabase: Supabase, householdId: string, assetId: string, bill: Bill) {
  return supabase.from("documents").insert({
    household_id: householdId,
    asset_id: assetId,
    kind: "invoice",
    file_name: bill.name,
    storage_path: bill.path,
    mime_type: bill.type,
    size_bytes: bill.size,
  });
}

/** Files left behind cost space but expose nothing, so a failure here is logged and not shown. */
async function removeFiles(supabase: Supabase, bucket: Bucket, paths: string[]) {
  if (paths.length === 0) return;
  const { error } = await supabase.storage.from(bucket).remove(paths);
  if (error) console.error(`Files could not be removed from ${bucket}`, error.message);
}

export async function createAsset(rawInput: AssetInput, rawFiles: AssetFiles): Promise<SaveResult> {
  const { household } = await requireViewer();
  const checked = checkAsset(readInput(rawInput), todayInIndia());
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
  const [warranty, bill] = await Promise.all([
    start_date || end_date
      ? supabase.from("warranties").insert({ household_id: household.id, asset_id: id, start_date, end_date })
      : null,
    files.bill ? saveBill(supabase, household.id, id, files.bill) : null,
  ]);
  const error = warranty?.error ?? bill?.error;
  if (error) {
    // All or nothing: a half-saved asset would come back as a duplicate on the next try.
    console.error("Asset details not saved", error.code);
    await supabase.from("assets").delete().eq("id", id);
    return { ok: false };
  }

  revalidatePath("/", "layout");
  return { ok: true, id };
}

async function saveWarranty(supabase: Supabase, householdId: string, assetId: string, dates: WarrantyDates) {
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
  const checked = checkAsset(readInput(rawInput), todayInIndia());
  if (!checked.ok) return checked;
  const supabase = await createClient();
  const [files, before] = await Promise.all([
    checkFiles(supabase, household.id, rawFiles),
    supabase.from("assets").select("image_path").eq("id", id).eq("household_id", household.id).maybeSingle(),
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
    (await saveWarranty(supabase, household.id, id, checked.warranty)) ??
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
