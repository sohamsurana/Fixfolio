import { categoryWords, knownBrands } from "@/content/products";
import { groupRows, placeOf, type Cell, type Row } from "./layout";
import type { BillReading, PageSize, ProductReading, Reading, Word } from "./types";
import { amountInWords, findAmounts, findDate, findDurations, type Amount } from "./values";

/** Below this, text read from a photo is marked for a second look. */
const SURE_CONFIDENCE = 80;
/** Codes have no spelling to check against, so one wrong letter goes unnoticed. */
const SURE_CODE_CONFIDENCE = 90;

type Found<T> = { value: T; cells: Cell[]; confidence: number };
type Context = { rows: Row[]; pages: PageSize[]; today: string; fromPhoto: boolean };
type Item = { name: string; nameCells: Cell[]; rows: Row[]; price: { amount: Amount; cell: Cell } | null };

function reading<T>(context: Context, found: Found<T> | null | undefined, sure = true, needed = SURE_CONFIDENCE): Reading<T> | null {
  if (!found) return null;
  return {
    value: found.value,
    sure: sure && found.confidence >= needed,
    source: found.cells.map((cell) => cell.text).join(" ").slice(0, 200),
    place: placeOf(found.cells, context.pages),
  };
}

/** Receipt printers leave wide gaps, so "Bill" and "No:" can end up as two cells. This puts such a label back together. */
function joinLabel(cells: Cell[], label: RegExp): Cell[] {
  if (cells.some((cell) => label.test(cell.text))) return cells;
  const at = cells.findIndex((cell, i) => cells[i + 1] && cells[i + 1].x0 - cell.x1 < cell.height * 2 && label.test(`${cell.text} ${cells[i + 1].text}`));
  if (at < 0) return cells;
  const [a, b] = [cells[at], cells[at + 1]];
  const joined: Cell = {
    ...a, text: `${a.text} ${b.text}`, confidence: Math.min(a.confidence, b.confidence),
    x1: b.x1, y0: Math.min(a.y0, b.y0), y1: Math.max(a.y1, b.y1),
    bends: { from: Math.min(a.bends.from, b.bends.from), to: Math.max(a.bends.to, b.bends.to) },
  };
  return cells.toSpliced(at, 2, joined);
}

/**
 * Finds a label and reads what belongs to it: after it in the same cell, in the
 * cells to its right, or just below it. `read` says whether the text is an answer.
 */
function findLabelled<T>(rows: Row[], label: RegExp, read: (text: string) => T | null, { below = true } = {}): Found<T> | null {
  for (const [index, { cells }] of rows.entries()) {
    const row = { cells: joinLabel(cells, label) };
    for (const [position, cell] of row.cells.entries()) {
      const match = label.exec(cell.text);
      if (!match) continue;
      const rest = cell.text.slice(match.index + match[0].length).replace(/^[\s:#.\-–=]+/, "");
      const same = rest && read(rest);
      if (same) return { value: same, cells: [cell], confidence: cell.confidence };
      for (const next of row.cells.slice(position + 1, position + 3)) {
        const value = read(next.text.replace(/^[\s:#.\-–=]+/, ""));
        if (value) return { value, cells: [cell, next], confidence: Math.min(cell.confidence, next.confidence) };
      }
      if (!below || rest) continue;
      // Text in the column beside it can sit at a height in between, so the next line isn't always the one below.
      const under = rows.slice(index + 1, index + 4).flatMap((next) => next.cells).find((item) =>
        item.page === cell.page && item.x0 < cell.x1 && item.x1 > cell.x0 && item.y0 - cell.y1 < cell.height * 3);
      const value = under && read(under.text);
      if (value) return { value, cells: [cell, under], confidence: Math.min(cell.confidence, under.confidence) };
    }
  }
  return null;
}

/** A code such as US-Q19YNZE: the first run without spaces, with a digit in it. */
const readCode = (shortest: number) => (text: string) => {
  const code = /^[A-Z0-9][A-Z0-9/\-_.]*[A-Z0-9]/i.exec(text)?.[0];
  return code && code.length >= shortest && code.length <= 40 && /\d/.test(code) && !/^\d+[.,]\d{2}$/.test(code) ? code : null;
};

// Amounts -------------------------------------------------------------------

const TOTAL_LABELS = [
  /\b(grand total|net payable|(net )?amount payable|total payable|invoice (total|value|amount)|bill amount|total invoice (value|amount)|amount paid|net amount)\b/i,
  /\b(total amount|total)\b/i,
];
const NOT_TOTAL = /sub ?-?total|total (tax|gst|qty|quantity|items?|discount|savings?|taxable)|taxable|in words|round/i;
/** Every rate that GST has been charged at on household goods. */
const GST_RATES = [0.05, 0.12, 0.18, 0.28, 0.4];
const near = (a: number, b: number) => Math.abs(a - b) <= 1;
const variants = (amount: Amount) => [amount.value, ...amount.others];

function rowAmounts(context: Context, row: Row) {
  return row.cells.flatMap((cell) => findAmounts(cell.text, { fromPhoto: context.fromPhoto }).map((amount) => ({ amount, cell })));
}

function findTotal(context: Context): { total: Reading<number>; row: Row } | null {
  const { rows } = context;
  const spelled = rows.flatMap((row, index) => {
    // Long amounts run on to the next line.
    const text = /in words/i.test(row.text) || /^rupees\b/i.test(row.text) ? `${row.text} ${/only/i.test(row.text) ? "" : rows[index + 1]?.text ?? ""}` : row.text;
    const value = /only|rupees|in words/i.test(text) ? amountInWords(text) : null;
    return value ? [{ value, row }] : [];
  })[0];

  const labelled = TOTAL_LABELS.flatMap((label) => rows.flatMap((row) => {
    if (!label.test(row.text) || NOT_TOTAL.test(row.text) || HEADER_WORDS.filter((word) => word.test(row.text)).length > 2) return [];
    const last = rowAmounts(context, row).at(-1);
    return last ? [{ ...last, row }] : [];
  }));

  if (spelled) {
    const agreeing = labelled.find(({ amount }) => variants(amount).some((value) => near(value, spelled.value)));
    if (agreeing) {
      const value = variants(agreeing.amount).find((item) => near(item, spelled.value))!;
      // Two separate places on the bill say the same thing.
      return { total: reading(context, { value, cells: [agreeing.cell], confidence: 100 })!, row: agreeing.row };
    }
    return { total: reading(context, { value: spelled.value, cells: spelled.row.cells, confidence: 100 }, labelled.length === 0 && !context.fromPhoto)!, row: spelled.row };
  }
  const best = labelled[0];
  if (!best) return null;
  const elsewhere = rows.filter((row) => row !== best.row).flatMap((row) => rowAmounts(context, row).map(({ amount }) => amount.value));
  const amountOn = (label: RegExp) => rows.filter((row) => label.test(row.text)).flatMap((row) => rowAmounts(context, row)).at(-1)?.amount.value;
  const before = amountOn(/\bsub ?-?total\b/i);
  const discount = amountOn(/\bdiscount\b/i);
  const checked = elsewhere.includes(best.amount.value)
    || (before !== undefined && discount !== undefined && near(before - discount, best.amount.value));
  return {
    total: reading(context, { value: best.amount.value, cells: [best.cell], confidence: best.cell.confidence }, !context.fromPhoto || checked)!,
    row: best.row,
  };
}

function findTax(context: Context, total: { total: Reading<number>; row: Row } | null, items: Item[]): Reading<number> | null {
  // Tax printed beside one product isn't the tax on the whole bill.
  const itemRows = new Set(items.flatMap((item) => item.rows));
  const rows = context.rows.filter((row) => !itemRows.has(row));
  const amountOn = (label: RegExp) => {
    for (const row of rows) {
      if (!label.test(row.text) || HEADER_WORDS.filter((word) => word.test(row.text)).length > 2) continue;
      const last = rowAmounts(context, row).at(-1);
      if (last) return { ...last, cells: [last.cell] };
    }
    return null;
  };
  const before = amountOn(/\b(taxable (value|amount)|sub ?-?total|total before tax)\b/i);
  const settle = (options: number[], cells: Cell[]) => {
    const confidence = Math.min(...cells.map((cell) => cell.confidence));
    const adds = total && options.find((tax) =>
      (before && variants(before.amount).some((base) => near(base + tax, total.total.value)))
      || GST_RATES.some((rate) => Math.abs((total.total.value - tax) * rate - tax) < 0.05));
    // Adding up to the total is better proof than how clear the print was.
    if (adds) return reading(context, { value: adds, cells, confidence: 100 });
    return reading(context, { value: options[0], cells, confidence }, false);
  };

  const whole = amountOn(/\b(total (tax|gst)|(tax|gst) (amount|total)|igst)\b/i);
  if (whole) return settle(variants(whole.amount), whole.cells);
  const central = amountOn(/\bcgst\b/i);
  const state = amountOn(/\b(sgst|utgst)\b/i);
  if (central && state) {
    const sums = variants(central.amount).flatMap((a) => variants(state.amount).filter((b) => near(a, b)).map((b) => Math.round((a + b) * 100) / 100));
    if (sums.length > 0) return settle(sums, [central.cell, state.cell]);
  }
  // Online shops print "TOTAL  tax  amount" under a table with a tax column.
  if (total && rows.some((row) => /tax/i.test(row.text) && /amount/i.test(row.text) && /total|price/i.test(row.text))) {
    const amounts = rowAmounts(context, total.row);
    if (amounts.length === 2 && amounts[0].amount.value < amounts[1].amount.value * 0.4) {
      return reading(context, { value: amounts[0].amount.value, cells: [amounts[0].cell], confidence: amounts[0].cell.confidence }, false);
    }
  }
  return null;
}

// Products --------------------------------------------------------------------

const DESCRIPTION = /\b(description|particulars?|items?|products?|goods|article)\b/i;
const HEADER_WORDS = [DESCRIPTION, /\b(qty|quantity|qnty)\b/i, /\b(rate|price|mrp)\b/i, /\b(amount|total|value)\b/i, /\bhsn|sac\b/i, /\b(tax|gst)\b/i, /\b(s\.?l?\.? ?no|sr\.? ?no)\b/i];
const TABLE_END = /^\W*(sub ?-?total|grand total|total|taxable value|cgst|sgst|igst|net payable|amount payable|round(ed)? off|discount|in words|rupees|payment)\b/i;
/** A total has its label first. Tax columns inside a product's own row don't count. */
const endsTable = (row: Row) => TABLE_END.test(row.cells.find((cell) => /[a-z]{3}/i.test(cell.text))?.text ?? "");
const EXTRA_LINE = /^(hsn|sac|model|serial|s\/n|sr\.? ?no|imei|color|colour|warranty|qty|mrp|batch|asin|sku|ean|barcode)\b/i;
const NOT_PRODUCT = /invoice|bill|memo|gst|phone|\bph\b|mobile|address|date|customer|order|payment|cash|upi|thank|warranty|delivery|shipping|installation|discount|\d{6}/i;

const tidyName = (text: string) => text
  .split(/\s\|\s|\bHSN\b/i)[0]
  .replace(/\s*[|(]?\s*\bB[0O][A-Z0-9]{8}\b\)?/g, "")
  .replace(/^\W+|[\s|,;:.-]+$/g, "")
  .replace(/\s+/g, " ")
  .slice(0, 160)
  .trim();

function findTableItems(context: Context): Item[] {
  const { rows } = context;
  const headerIndex = rows.findIndex((row) => DESCRIPTION.test(row.text) && HEADER_WORDS.filter((word) => word.test(row.text)).length >= 2 && row.cells.length >= 2);
  if (headerIndex < 0) return [];
  // On paper that isn't quite flat, one line of headings can come out as two.
  const next = rows[headerIndex + 1];
  const split = next && next.page === rows[headerIndex].page && HEADER_WORDS.filter((word) => word.test(next.text)).length >= 2 && rowAmounts(context, next).length === 0
    && next.cells.every((cell) => rows[headerIndex].cells.every((other) => cell.x0 >= other.x1 || cell.x1 <= other.x0));
  const header = split ? { ...next, cells: [...rows[headerIndex].cells, ...next.cells].sort((a, b) => a.x0 - b.x0) } : rows[headerIndex];
  // Some shops print the kind of product in one column and its name in the next.
  const named = header.cells.findIndex((cell) => /\b(description|particulars?)\b/i.test(cell.text));
  const position = named >= 0 ? named : header.cells.findIndex((cell) => DESCRIPTION.test(cell.text));
  const column = header.cells[position];
  const nextColumn = header.cells[position + 1]?.x0 ?? Infinity;
  // A heading is often centred over names that start further left.
  const before = header.cells[position - 1]?.x1 ?? 0;
  const inColumn = (cell: Cell) => cell.x0 < nextColumn - column.height * 0.5 && (cell.x1 > column.x0 - column.height || cell.x0 > before) && /[a-z]{2}/i.test(cell.text)
    && !/^(s[lr]?\.? ?)?no\.?$/i.test(cell.text);

  // What a product came to is under the last money column. An amount from another column would be the wrong one.
  const lastColumn = header.cells.findLast((cell) => /amount|total|price|value|rate/i.test(cell.text));

  const items: Item[] = [];
  for (const row of rows.slice(headerIndex + (split ? 2 : 1))) {
    if (row.page !== header.page || endsTable(row)) break;
    const cells = row.cells.filter(inColumn);
    const price = rowAmounts(context, row).filter(({ cell }) => !cells.includes(cell) && (!lastColumn || cell.x1 > lastColumn.x0 - cell.height)).at(-1) ?? null;
    const last = items.at(-1);
    const starts = price || (cells.length > 0 && rowAmounts(context, row).some(({ cell }) => !cells.includes(cell)));
    if (starts && cells.length > 0) items.push({ name: "", nameCells: cells, rows: [row], price });
    else if (last) {
      last.rows.push(row);
      last.price ??= price;
      const extras = last.rows.some((item) => item.cells.some((cell) => inColumn(cell) && EXTRA_LINE.test(cell.text)));
      if (!extras) last.nameCells.push(...cells);
    } else if (cells.length > 0 && !HEADER_WORDS.some((word) => word.test(row.text))) {
      items.push({ name: "", nameCells: cells, rows: [row], price });
    }
  }
  return items;
}

/** Small shops print no table: a thing on the left and its amount on the right. */
function findReceiptItems(context: Context): Item[] {
  const { rows } = context;
  const end = rows.findIndex((row) => endsTable(row) && rowAmounts(context, row).length > 0);
  return rows.slice(0, end < 0 ? 0 : end).flatMap((row, index) => {
    const price = rowAmounts(context, row).at(-1);
    const [first] = row.cells;
    if (!price || row.cells.length < 2 || price.cell === first || !/[a-z]{3}/i.test(first.text)) return [];
    if (NOT_PRODUCT.test(row.text) || /^qty\b/i.test(first.text)) return [];
    // A long name carries on below, with nothing beside it.
    const [more, ...beside] = rows[index + 1]?.cells ?? [];
    const wraps = more && beside.length === 0 && Math.abs(more.x0 - first.x0) < first.height && more.y0 - first.y1 < first.height
      && /^[a-z][a-z -]{2,}$/i.test(more.text) && more.confidence >= SURE_CONFIDENCE && !NOT_PRODUCT.test(more.text) && !EXTRA_LINE.test(more.text) && !endsTable(rows[index + 1]);
    return [{ name: "", nameCells: wraps ? [first, more] : [first], rows: [row], price }];
  });
}

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const brandPatterns = [...knownBrands]
  .sort((a, b) => b.length - a.length)
  .map((name) => ({ name, pattern: new RegExp(`(?<![\\w])${escape(name).replace(/ /g, "\\s?")}(?![\\w])`, "i") }));
/** Brands that are also everyday words count only at the start of a name. */
const everydayWords = ["Nothing", "Orient", "Sharp", "Honor", "Apple", "Kent", "Prestige", "Symphony", "Venus", "Pigeon", "Butterfly", "Google", "Luminous", "Marshall"];

function findBrand(text: string) {
  return brandPatterns
    .flatMap(({ name, pattern }) => {
      const at = text.search(pattern);
      return at < 0 || (at > 0 && everydayWords.includes(name)) ? [] : [{ name, at }];
    })
    .sort((a, b) => a.at - b.at || b.name.length - a.name.length)[0]?.name ?? null;
}

const UNIT_LIKE = /^\d|^(B[0O][A-Z0-9]{8}|R\d{2,3}[A-Z]?|WIFI\d|USB\d?|MP\d|FHD\d*|UHD\d*|HD\d+|DDR\d|RTX\d+|GTX\d+|I[3579]|GEN\d+|4K|5G)$/i;

/** A code inside the product's own line, such as RT28C3053S8/HL. Only a suggestion, so it is always marked. */
function codeInName(text: string) {
  return text.split(/[\s,|()[\]]+/).find((part) =>
    /^[A-Z0-9][A-Z0-9/\-.]{4,}$/.test(part) && !UNIT_LIKE.test(part) && (part.match(/\d/g)?.length ?? 0) >= 2 && /[A-Z]/.test(part)) ?? null;
}

const MODEL = /\bmodel\b(\s*(no|number|name|code|id))?\b\.?/i;
const SERIAL = /\b(serial|sr|sl)\b\.?\s*(no|number|num)?\b\.?|\bs\/n\b/i;
const IMEI = /\bimei\b\s*(no|number|1)?\b\.?(\s*\/\s*serial( no)?)?/i;

/** In a narrow column the number can land a line or two below "IMEI/Serial No:". */
function findWrappedSerial(rows: Row[]): Found<string> | null {
  for (const [index, row] of rows.entries()) {
    const label = row.cells.find((cell) => /\b(serial|imei)\b[^\d]*$/i.test(cell.text));
    if (!label) continue;
    for (const below of rows.slice(index + 1, index + 3)) {
      const cell = below.cells.find((item) => Math.abs(item.x0 - label.x0) < label.height * 2);
      const value = cell && !/\s/.test(cell.text) ? readCode(8)(cell.text) : null;
      if (value) return { value, cells: [label, cell!], confidence: Math.min(label.confidence, cell!.confidence) };
    }
  }
  return null;
}

function readProduct(context: Context, item: Item, only: boolean, total: Reading<number> | null): ProductReading {
  const search = only ? [...item.rows, ...context.rows] : item.rows;
  const nameConfidence = Math.min(...item.nameCells.map((cell) => cell.confidence));
  const name: Found<string> = { value: item.name, cells: item.nameCells, confidence: nameConfidence };

  const labelledBrand = findLabelled(search, /\b(brand|make)\b/i, (text) => /^[A-Za-z][\w .&-]{1,40}$/.exec(text)?.[0] ?? null, { below: false });
  const knownBrand = findBrand(item.name);
  const code = codeInName(item.nameCells.map((cell) => cell.text).join(" "));
  const labelledModel = findLabelled(search, MODEL, readCode(3), { below: false });
  const serial = findLabelled(search, SERIAL, readCode(6), { below: false }) ?? findWrappedSerial(item.rows);
  const imei = serial ? null : findLabelled(search, IMEI, (text) => /^\d{15}\b/.exec(text.replace(/(?<=\d) (?=\d)/g, ""))?.[0] ?? null, { below: false });
  const slug = categoryWords.find(([, words]) => words.test(item.name))?.[0];

  const [value] = item.price ? [item.price.amount.value] : [];
  const lineCheck = item.price && total && variants(item.price.amount).includes(total.value);
  return {
    // One word is seldom a whole name: the rest of the line may have been missed.
    name: reading(context, name, item.name.includes(" "), context.fromPhoto ? SURE_CODE_CONFIDENCE : SURE_CONFIDENCE),
    brand: knownBrand ? reading(context, { ...name, value: knownBrand }) : reading(context, labelledBrand),
    model: labelledModel ? reading(context, labelledModel, true, SURE_CODE_CONFIDENCE) : code ? reading(context, { ...name, value: code }, false) : null,
    serial: reading(context, serial, true, SURE_CODE_CONFIDENCE) ?? reading(context, imei, true, SURE_CODE_CONFIDENCE),
    // One thing on the bill cost what the bill came to, with tax and discount.
    price: only && total ? total
      : value !== undefined ? reading(context, { value, cells: [item.price!.cell], confidence: item.price!.cell.confidence }, Boolean(lineCheck)) : null,
    category: slug ? reading(context, { ...name, value: slug }, false) : null,
  };
}

// The shop ----------------------------------------------------------------------

const SHOP_WORDS = /\b(electronics?|electricals?|pvt|private|ltd|limited|llp|stores?|traders?|trading|enterprises?|appliances?|agency|agencies|mart|retail|digital|sales|showroom|furniture|mobiles?|computers?|communications?|world|emporium|bros|brothers|sons|company|co)\b/i;
const NOT_SHOP = /^\d{2}[A-Z]{5}|invoice|\bbill\b|supply|cash memo|\bmemo\b|estimate|receipt|quotation|original|duplicate|triplicate|recipient|gst|\bpan\b|phone|\bph\b|\btel\b|mobile no|email|@|www\.|\.com|\bdate\b|\bdated\b|order|customer|page \d|\d{6}|ship to|billing|shipping|buyer|\broad\b|\bstreet\b|nagar|\bplot\b|\bfloor\b/i;

function findMerchant(context: Context, items: Item[]): Reading | null {
  const { rows } = context;
  // Tally, which many shops bill with, adds "(from 1-Apr-2024)" to the shop's name.
  const readName = (whole: string) => {
    const text = whole.replace(/\s*-?\s*\(\s*from\b.*$/i, "");
    return /[a-z]{3}/i.test(text) && !NOT_SHOP.test(text) ? text.replace(/[\s,;:.*-]+$/, "").slice(0, 200) : null;
  };
  const labelled = findLabelled(rows, /\b(s?old by|seller|supplier|merchant)( name)?\b/i, readName);
  if (labelled) return reading(context, labelled);
  const signed = findLabelled(rows, /^for\b(?=\s+(m\/s\.? )?[A-Z])/i, (text) => (SHOP_WORDS.test(text) ? readName(text.replace(/^m\/s\.? /i, "")) : null), { below: false });

  const stop = rows.findIndex((row) => row === items[0]?.rows[0] || /bill to|billed to|ship to|billing address|buyer|customer/i.test(row.text) || HEADER_WORDS.filter((word) => word.test(row.text)).length > 2);
  const top = rows.slice(0, Math.min(stop < 0 ? 8 : stop, 8)).filter((row) => row.page === 0).flatMap((row) => row.cells)
    .filter((cell) => readName(cell.text));
  const tallest = top.sort((a, b) => b.height - a.height)[0];
  if (!tallest) return reading(context, signed, false);
  const value = readName(tallest.text)!;
  const agrees = signed?.value.toLowerCase() === value.toLowerCase();
  return reading(context, { value, cells: [tallest], confidence: tallest.confidence }, agrees || SHOP_WORDS.test(value));
}

// Everything together --------------------------------------------------------------

function findInvoiceNumber(context: Context): Reading | null {
  const found = findLabelled(context.rows, /\b(tax )?(invoice|bill|receipt|memo)\s*(no|number|num|id|#)\b\.?|\b(invoice|bill|receipt)\s*#/i, readCode(1));
  // On a photo, a very short number may be the end of a longer one.
  if (found) return reading(context, found, !context.fromPhoto || found.value.length > 3, SURE_CODE_CONFIDENCE);
  if (!context.fromPhoto) return null;
  // The small "No:" is the first thing to get lost in a blurred photo.
  const bare = findLabelled(context.rows, /\b(invoice|bill)$/i, (text) => (findDate(text) || findAmounts(text, { fromPhoto: true }).length > 0 ? null : readCode(4)(text)), { below: false });
  return reading(context, bare, false);
}

function findPurchaseDate(context: Context): Reading | null {
  const labels = [/\b(invoice|bill|purchase|memo|receipt)\s*(date|dt)\b\.?/i, /\bdated?\b/i, /\border(ed)? (date|on)\b/i];
  for (const [index, label] of labels.entries()) {
    const rows = context.rows.filter((row) => index !== 1 || !/due|delivery|expiry|warranty|valid|order|print|dispatch|ack/i.test(row.text));
    const found = findLabelled(rows, label, (text) => findDate(text));
    if (!found) continue;
    const { date, sure } = found.value;
    // A bill can't be from tomorrow, so a digit was misread.
    return reading(context, { ...found, value: date }, sure && index < 2 && date <= context.today);
  }
  return null;
}

function findWarranty(context: Context) {
  const rows = context.rows.filter((row) => /\b(warranty|warrantee|guarantee)\b/i.test(row.text) && !/\b(no|without) (warranty|guarantee)\b/i.test(row.text));
  let end: Reading | null = null;
  let months: Reading<number[]> | null = null;
  for (const row of rows) {
    const confidence = Math.min(...row.cells.map((cell) => cell.confidence));
    const until = /\b(valid \w{2,5}|till|until|up ?to|through|expires?( on)?|ends?( on)?|expiry( date)?|end date)\b(.{0,40})/i.exec(row.text);
    const date = until && findDate(until[0]);
    if (date) end ??= reading(context, { value: date.date, cells: row.cells, confidence }, date.sure);
    const lengths = findDurations(row.text);
    // An offer of extra cover is not cover that came with the product.
    if (lengths.length > 0) months ??= reading(context, { value: lengths, cells: row.cells, confidence }, lengths.length === 1 && !/extend|optional|additional|available/i.test(row.text));
  }
  return { end, months };
}

/** Turns the words on a bill into details. It only ever returns what the bill says. */
export function extractBill(words: Word[], pages: PageSize[], { today, fromPhoto }: { today: string; fromPhoto: boolean }): BillReading {
  const context: Context = { rows: groupRows(words), pages, today, fromPhoto };
  const total = findTotal(context);
  const table = findTableItems(context);
  const items = (table.length > 0 ? table : findReceiptItems(context))
    .map((item) => ({ ...item, name: tidyName(item.nameCells.map((cell) => cell.text.replace(/^\d{1,2}[.)]?\s+(?=[A-Z])/i, "")).join(" ")) }))
    .filter((item) => /[a-z]{2}/i.test(item.name))
    .slice(0, 20);
  const warranty = findWarranty(context);
  return {
    merchant: findMerchant(context, items),
    invoiceNumber: findInvoiceNumber(context),
    purchaseDate: findPurchaseDate(context),
    total: total?.total ?? null,
    tax: findTax(context, total, items),
    warrantyEnd: warranty.end,
    warrantyMonths: warranty.months,
    products: items.map((item) => readProduct(context, item, items.length === 1, total?.total ?? null)),
  };
}
