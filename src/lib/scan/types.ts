/** Where something sits on a page, as shares of its width and height, so it fits any size it is shown at. */
export type Place = { page: number; left: number; top: number; right: number; bottom: number };

/**
 * A piece of text found on a page. `confidence` is 0 to 100, and always 100 for text stored inside a PDF.
 * On curled paper its place is where it would be if the paper were flat, and `bend` is how far down the picture shows it from there.
 */
export type Word = { text: string; confidence: number; page: number; x0: number; y0: number; x1: number; y1: number; bend?: number };

export type PageSize = { width: number; height: number };

/**
 * One detail read from a bill. `sure` is false when the person should look twice.
 * `source` is the text it came from. A detail that isn't on the bill is null, never a guess.
 */
export type Reading<T = string> = { value: T; sure: boolean; source: string; place: Place };

export type ProductReading = {
  name: Reading | null;
  brand: Reading | null;
  model: Reading | null;
  serial: Reading | null;
  price: Reading<number> | null;
  /** Worked out from the product's own words, so it always needs a look. */
  category: Reading | null;
};

export type BillReading = {
  merchant: Reading | null;
  invoiceNumber: Reading | null;
  /** YYYY-MM-DD */
  purchaseDate: Reading | null;
  total: Reading<number> | null;
  tax: Reading<number> | null;
  /** Only when the bill prints the date itself. */
  warrantyEnd: Reading | null;
  /** Every length printed next to the word warranty, in months. */
  warrantyMonths: Reading<number[]> | null;
  /** One entry for each thing on the bill. Empty when no product line was found. */
  products: ProductReading[];
};
