/**
 * What works today. Turn a feature on in the phase that ships it, and the
 * "Coming soon" labels on the public pages disappear.
 */
export const featureAvailability = {
  assets: false,
  warranties: false,
  serviceHistory: false,
  billScanner: false,
  reminders: false,
  technicianAccess: false,
  resalePassport: false,
  payments: false,
} as const satisfies Record<string, boolean>;

export type FeatureKey = keyof typeof featureAvailability;

export const allFeaturesLive = Object.values(featureAvailability).every(Boolean);
