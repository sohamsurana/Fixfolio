import type { AssetDetail } from "./data";
import { assetFields, type AssetInput } from "./validation";

export const emptyAsset = Object.fromEntries(assetFields.map((field) => [field, ""])) as AssetInput;

/** Turns a saved asset back into what the form shows. */
export function assetToInput(asset: AssetDetail): AssetInput {
  const warranty = asset.warranties.find((item) => item.warranty_type === "manufacturer");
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
    condition: asset.condition ?? "",
    expected_resale_price: asset.expected_resale_price?.toString() ?? "",
    notes: asset.notes ?? "",
  };
}
