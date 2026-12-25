/** What a resale passport holds. The database builds it, so this only describes the result. */
export type PassportReport = {
  name: string;
  brand: string;
  model_number: string | null;
  category: string;
  category_slug: string;
  condition: string | null;
  purchase_date: string | null;
  warranties: { type: string; start_date: string | null; end_date: string | null }[];
  services: {
    date: string;
    type: string;
    description: string | null;
    /** Sent by a technician and approved by the owner. Everything else is only the owner's word. */
    confirmed: boolean;
    parts: { name: string; quantity: number }[];
    /** Missing unless the owner chose to share costs. */
    total?: number;
  }[];
  /** These three are missing unless the owner chose to share them. */
  serial_number?: string | null;
  purchase_price?: number | null;
  documents?: { kind: string; count: number }[];
};

/** What the owner may add to a passport. All of it is off until they turn it on. */
export const passportExtras = ["serial", "price", "costs", "documents"] as const;
export type PassportExtra = (typeof passportExtras)[number];
export type PassportOptions = Record<PassportExtra, boolean>;

export const passportDayChoices = [7, 30, 90] as const;
export type PassportDays = (typeof passportDayChoices)[number];

/** Arguments come from the browser. Anything but a plain `true` counts as "don't share". */
export function readPassportOptions(raw: unknown): PassportOptions {
  const source = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
  return { serial: source.serial === true, price: source.price === true, costs: source.costs === true, documents: source.documents === true };
}

export const isPassportDays = (value: unknown): value is PassportDays => passportDayChoices.some((days) => days === value);
