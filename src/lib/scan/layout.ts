import type { PageSize, Place, Word } from "./types";

/** Words that sit together, such as one table cell. */
export type Cell = Word & {
  /** The usual height of its letters, whatever specks are next to them. */
  height: number;
  /** The least and the most that the picture shows its words below their place, on curled paper. */
  bends: { from: number; to: number };
};
export type Row = { cells: Cell[]; text: string; page: number };

/** How wide a space must be, compared with the height of the text, to start a new cell. */
const CELL_GAP = 0.9;
const MIN_CONFIDENCE = 25;
/** Dirt and shadows are usually read as one or two unclear letters. */
const isSpeck = (word: Word) => /^\D{1,2}$/.test(word.text) && word.confidence < 75;

const cleanWord = (text: string) => text.replace(/^[|[\]{}_—~“”‘’«»]+|[|[\]{}_—~“”‘’«»]+$/g, "").trim();

function median(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

function toCells(words: Word[]): Cell[] {
  const height = median(words.map((word) => word.y1 - word.y0));
  const cells: (Word & { scores: number[]; heights: number[]; bends: Cell["bends"] })[] = [];
  for (const word of [...words].sort((a, b) => a.x0 - b.x0)) {
    const last = cells.at(-1);
    if (last && word.x0 - last.x1 <= height * CELL_GAP) {
      // A PDF can store one word in several pieces that touch.
      last.text += word.x0 - last.x1 < height * 0.12 && word.confidence === 100 ? word.text : ` ${word.text}`;
      last.scores.push(word.confidence);
      last.heights.push(word.y1 - word.y0);
      last.bends = { from: Math.min(last.bends.from, word.bend ?? 0), to: Math.max(last.bends.to, word.bend ?? 0) };
      last.x1 = Math.max(last.x1, word.x1);
      last.y0 = Math.min(last.y0, word.y0);
      last.y1 = Math.max(last.y1, word.y1);
    } else {
      cells.push({ ...word, scores: [word.confidence], heights: [word.y1 - word.y0], bends: { from: word.bend ?? 0, to: word.bend ?? 0 } });
    }
  }
  // A cell is only as reliable as its weakest word.
  return cells.map(({ scores, heights, ...cell }) => ({ ...cell, confidence: Math.min(...scores), height: median(heights) }));
}

const area = (word: Word) => (word.x1 - word.x0) * (word.y1 - word.y0);

function overlap(a: Word, b: Word) {
  if (a.page !== b.page) return 0;
  const width = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
  const height = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
  return width > 0 && height > 0 ? (width * height) / Math.max(1, Math.min(area(a), area(b))) : 0;
}

/** Joins two readings of the same page. Where both saw something, the clearer one stays. */
export function mergeWords(...readings: Word[][]): Word[] {
  const kept: Word[] = [];
  for (const word of readings.flat().sort((a, b) => b.confidence - a.confidence)) {
    if (!kept.some((other) => overlap(word, other) > 0.3)) kept.push(word);
  }
  return kept;
}

/** Puts loose words back into the lines that a person sees, whatever order the reader found them in. */
export function groupRows(words: Word[]): Row[] {
  const usable = words
    .map((word) => ({ ...word, text: cleanWord(word.text) }))
    .filter((word) => /[\p{L}\p{N}₹#]/u.test(word.text) && word.confidence >= MIN_CONFIDENCE && !isSpeck(word) && word.y1 > word.y0)
    .sort((a, b) => a.page - b.page || a.y0 + a.y1 - (b.y0 + b.y1));

  const lines: { page: number; middle: number; words: Word[] }[] = [];
  for (const word of usable) {
    const middle = (word.y0 + word.y1) / 2;
    const reach = (word.y1 - word.y0) * 0.5;
    const line = lines.findLast((item) => item.page === word.page && Math.abs(item.middle - middle) <= reach);
    if (line) {
      line.words.push(word);
      line.middle = median(line.words.map((item) => (item.y0 + item.y1) / 2));
    } else {
      lines.push({ page: word.page, middle, words: [word] });
    }
  }
  return lines
    .sort((a, b) => a.page - b.page || a.middle - b.middle)
    .map((line) => {
      const cells = toCells(line.words);
      return { cells, page: line.page, text: cells.map((cell) => cell.text).join(" ") };
    });
}

export function placeOf(cells: Cell[], pages: PageSize[]): Place {
  const { page } = cells[0];
  const size = pages[page];
  const same = cells.filter((cell) => cell.page === page).map((cell) => {
    const { from, to } = cell.bends;
    return { ...cell, y0: cell.y0 + from, y1: cell.y1 + to };
  });
  return {
    page,
    left: Math.min(...same.map((cell) => cell.x0)) / size.width,
    top: Math.min(...same.map((cell) => cell.y0)) / size.height,
    right: Math.max(...same.map((cell) => cell.x1)) / size.width,
    bottom: Math.max(...same.map((cell) => cell.y1)) / size.height,
  };
}
