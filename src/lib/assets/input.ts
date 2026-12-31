import type { AssetDetail } from "./data";
import { assetFields, type AssetInput } from "./validation";

/** The repeating reminder that the form's service interval stands for. */
export const findInterval = (asset: AssetDetail) => asset.maintenance_reminders.find((reminder) => reminder.is_service_interval);

export const emptyAsset = Object.fromEntries(assetFields.map((field) => [field, ""])) as AssetInput;

/** Turns a saved asset back into what the form shows. */
export function assetToInput(asset: AssetDetail): AssetInput {
  const warranty = asset.warranties.find((item) => item.warranty_type === "manufacturer");
  const interval = findInterval(asset);
  return {
    category_id: asset.category.id,
    name: asset.name,
    brand: asset.brand,
    model_number: asset.model_number ?? "",
    serial_number: asset.serial_number ?? "",
    purchase_date: asset.purchase_date ?? "",
    purchase_price: asset.purchase_price?.toString() ?? "",
    seller_name: asset.seller_name ?? "",
    purchase_location: asset.purchase_location ?? "",
    warranty_start: warranty?.start_date ?? "",
    warranty_end: warranty?.end_date ?? "",
    service_every: interval?.repeat_every?.toString() ?? "",
    service_unit: interval?.repeat_unit ?? "",
    service_last: (interval?.repeat_every && interval.last_done_on) || "",
    condition: asset.condition ?? "",
    expected_resale_price: asset.expected_resale_price?.toString() ?? "",
    notes: asset.notes ?? "",
  };
}
