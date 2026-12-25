import { isPlainDate } from "@/lib/dates";

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTH = `(${MONTHS.join("|")})[a-z]*`;
const pad = (value: string | number) => String(value).padStart(2, "0");
const fullYear = (year: string) => (year.length === 2 ? `20${year}` : year);

/**
 * The first date in a piece of text. Indian bills put the day first, so
 * 03/04/2025 is 3 April. `sure` is false when only month-first makes sense.
 */
export function findDate(text: string): { date: string; sure: boolean } | null {
  const attempts: (() => { date: string; sure: boolean } | null)[] = [
    () => {
      const match = /\b(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\b/.exec(text);
      return match && { date: `${match[1]}-${pad(match[2])}-${pad(match[3])}`, sure: true };
    },
    () => {
      const match = /\b(\d{1,2})\s?[-/.]\s?(\d{1,2})\s?[-/.]\s?(\d{4}|\d{2})\b/.exec(text);
      if (!match) return null;
      const [, first, second, year] = match;
      const monthFirst = Number(second) > 12 && Number(first) <= 12;
      const [day, month] = monthFirst ? [second, first] : [first, second];
      return { date: `${fullYear(year)}-${pad(month)}-${pad(day)}`, sure: !monthFirst };
    },
    () => {
      const match = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?[\\s-/.,]*${MONTH}[\\s-/.,']*(\\d{4}|\\d{2})\\b`, "i").exec(text);
      return match && { date: `${fullYear(match[3])}-${pad(MONTHS.indexOf(match[2].toLowerCase()) + 1)}-${pad(match[1])}`, sure: true };
    },
    () => {
      const match = new RegExp(`\\b${MONTH}[\\s-/.]*(\\d{1,2})(?:st|nd|rd|th)?[\\s,-/.]+(\\d{4})\\b`, "i").exec(text);
      return match && { date: `${match[3]}-${pad(MONTHS.indexOf(match[1].toLowerCase()) + 1)}-${pad(match[2])}`, sure: true };
    },
  ];
  for (const attempt of attempts) {
    const found = attempt();
    if (found && isPlainDate(found.date) && found.date >= "1990-01-01" && found.date <= "2100-12-31") return found;
  }
  return null;
}

/**
 * An amount as printed, and what else it could be. Text recognition has no
 * rupee sign to learn from, so on a photo "₹38,490" often comes back as "238,490".
 */
export type Amount = { value: number; others: number[]; start: number };

const AMOUNT = /(₹|rs\.?|inr|[¥%€$£?&*z])?\s*(\d{1,3}(?:,\d{2,3})+(?:\.\d{1,2})?|\d+\.\d{2}|\d{1,9})(?![\d/%,-]|\.\d|\s?%)/gi;

export function findAmounts(text: string, { fromPhoto, plainNumbers = false }: { fromPhoto: boolean; plainNumbers?: boolean }): Amount[] {
  const found: Amount[] = [];
  for (const match of text.matchAll(AMOUNT)) {
    const [whole, sign, digits] = match;
    const before = text[match.index - 1] ?? " ";
    if (/[\w/.-]/.test(before) && !sign) continue;
    const written = /[,.]/.test(digits) || (sign && /₹|rs|inr/i.test(sign));
    if (!written && !plainNumbers) continue;
    const others: number[] = [];
    if (fromPhoto && !sign && digits.length > 3) others.push(Number(digits.slice(1).replaceAll(",", "")));
    found.push({ value: Number(digits.replaceAll(",", "")), others: others.filter((value) => value > 0), start: match.index + whole.length - digits.length });
  }
  return found;
}

const UNITS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen",
  "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
const SCALES: Record<string, number> = { thousand: 1e3, lakh: 1e5, lakhs: 1e5, lac: 1e5, lacs: 1e5, million: 1e6, crore: 1e7, crores: 1e7 };

/** Reads "Rupees Thirty Eight Thousand Four Hundred Ninety Only" as whole rupees. Null if the words don't make a number. */
export function amountInWords(text: string): number | null {
  const words = text.toLowerCase()
    .replace(/fourty/g, "forty")
    .replace(/\b(and|rupees)\s+((\w+[\s-]+){0,2}pais[ae]\b).*$/, " only")
    .split(/[^a-z]+/);
  let total = 0;
  let group = 0;
  let started = false;
  let scaled = false;
  for (const word of words) {
    if (UNITS.includes(word)) { group += UNITS.indexOf(word); started = true; }
    else if (TENS.indexOf(word) > 1) { group += TENS.indexOf(word) * 10; started = true; }
    else if (word === "hundred" && group > 0) { group *= 100; scaled = true; }
    else if (word in SCALES && group > 0) { total += group * SCALES[word]; group = 0; scaled = true; }
    else if (started && (word === "only" || word === "rupees")) break;
  }
  // "One" or "two" alone is ordinary text, not an amount.
  return scaled ? total + group : null;
}

/** Lengths of time in a sentence, in months: "2 years on product, 5 years on tank" gives 24 and 60. */
export function findDurations(text: string): number[] {
  const months: number[] = [];
  for (const match of text.matchAll(/\b(\d{1,3}|[a-z]+)\s*(?:\(\w+\)\s*)?[- ]?(years?|yrs?|months?|mths?)\b/gi)) {
    const count = /^\d/.test(match[1]) ? Number(match[1]) : UNITS.indexOf(match[1].toLowerCase());
    const length = /^y/i.test(match[2]) ? count * 12 : count;
    if (count > 0 && length <= 600 && !months.includes(length)) months.push(length);
  }
  return months;
}
