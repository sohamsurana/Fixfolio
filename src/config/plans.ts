/** Planned prices and limits. They are starting assumptions, so change them here only. */
export const plans = {
  free: { priceInr: 0, assetLimit: 10, documentMb: 100, billScans: 3 },
  premium: { priceInr: 99, billScansPerYear: 50 },
  technician: { priceInr: 299 },
} as const;
