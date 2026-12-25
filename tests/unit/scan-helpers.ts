import type { AiBill } from "@/lib/scan/ai-result";
import type { Word } from "@/lib/scan/types";

/** Lays text out as a page would: each line holds pieces of text and where they start. */
export function words(lines: [number, string][][]): Word[] {
  return lines.flatMap((line, row) => line.flatMap(([start, text]) => {
    let x = start;
    return text.split(" ").map((word) => {
      const x0 = x;
      const x1 = x0 + word.length * 8;
      x = x1 + 5;
      return { text: word, confidence: 100, page: 0, x0, x1, y0: 40 + row * 30, y1: 56 + row * 30 };
    });
  }));
}

export const emptyAiBill: AiBill = {
  merchant: null, invoice_number: null, purchase_date: null, total: null, tax: null, warranty_months: null, warranty_end: null, products: [],
};
