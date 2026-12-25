import { isUuid } from "@/lib/assets/validation";
import { serviceTypes, type ServiceType } from "./validation";

export type ServiceFilters = { asset: string; type: ServiceType | ""; year: string };

/** Reads filters from the address bar and ignores anything it does not know. */
export function readServiceFilters(params: Record<string, string | string[] | undefined>): ServiceFilters {
  const { asset, type, year } = params;
  return {
    asset: isUuid(asset) ? asset : "",
    type: serviceTypes.find((item) => item === type) ?? "",
    year: typeof year === "string" && /^\d{4}$/.test(year) ? year : "",
  };
}

export function filterRecords<T extends { asset_id: string; service_type: string; service_date: string }>(records: T[], filters: ServiceFilters): T[] {
  return records.filter((record) =>
    (!filters.asset || record.asset_id === filters.asset)
    && (!filters.type || record.service_type === filters.type)
    && (!filters.year || record.service_date.startsWith(filters.year)));
}
