import { evenOut, findBend, findTilt, isSideways, removeLines, toGrey, unbend, type Grey } from "./image";
import { mergeWords } from "./layout";
import { findPaper, layFlat, paperSize } from "./page";
import type { PageSize, Word } from "./types";

/** Runs only in the browser. The bill's pages and text stay in this tab. */
const FILES = "/scanner";
const MAX_PAGES = 3;
/** Enough detail for small print, without running a phone out of memory. */
const MAX_EDGE = 2400;
const MIN_WIDTH = 1200;
/** Photos are opened at up to this many pixels, which every phone browser can draw. */
const MAX_PIXELS = 12_500_000;
/** The size at which the paper is looked for. */
const SMALL_EDGE = 400;
/** A PDF with less text than this is a scan, so its pages are read as pictures. */
const MIN_TEXT = 40;

export type ScannedPage = PageSize & { image: string };
export type ScannedBill = { pages: ScannedPage[]; words: Word[]; fromPhoto: boolean; morePages: boolean; turns: number };
export type ScanProgress = { stage: "opening" | "preparing" | "reading"; share: number };
export type ScanProblem = "unreadable" | "locked" | "failed";
export class ScanError extends Error {
  constructor(readonly problem: ScanProblem) { super(problem); }
}

type Options = { onProgress: (progress: ScanProgress) => void; signal: AbortSignal; /** Which way up to read it. Left out, the scanner works it out. */ quarterTurns?: number };

function newCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new ScanError("failed");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  return { canvas, context };
}

/** Draws a picture again, turned by some degrees around its middle, with room for its corners. */
function turned(source: HTMLCanvasElement, degrees: number) {
  const angle = (degrees * Math.PI) / 180;
  const [across, down] = [Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle))];
  const { canvas, context } = newCanvas(source.width * across + source.height * down, source.width * down + source.height * across);
  context.translate(canvas.width / 2, canvas.height / 2);
  context.rotate(angle);
  context.drawImage(source, -source.width / 2, -source.height / 2);
  return canvas;
}

function resized(source: HTMLCanvasElement | ImageBitmap, scale: number) {
  const { canvas, context } = newCanvas(source.width * scale, source.height * scale);
  context.imageSmoothingQuality = "high";
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

const pixelsOf = (canvas: HTMLCanvasElement) => canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height);

const greyOf = (canvas: HTMLCanvasElement) =>
  toGrey(pixelsOf(canvas).data, canvas.width, canvas.height);

function canvasOf({ data, width, height }: Grey) {
  const { canvas, context } = newCanvas(width, height);
  const image = context.createImageData(width, height);
  for (let i = 0, j = 0; i < data.length; i++, j += 4) {
    image.data[j] = image.data[j + 1] = image.data[j + 2] = data[i];
    image.data[j + 3] = 255;
  }
  context.putImageData(image, 0, 0);
  return canvas;
}

async function pictureOf(canvas: HTMLCanvasElement): Promise<ScannedPage> {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
  if (!blob) throw new ScanError("failed");
  return { width: canvas.width, height: canvas.height, image: URL.createObjectURL(blob) };
}

/** How much to enlarge or shrink a page for reading. Narrow receipts are enlarged. */
const readingScale = (width: number, height: number) =>
  Math.min(MAX_EDGE / Math.max(width, height), Math.max(1, MIN_WIDTH / Math.min(width, height)));

/** Opens a photo and cuts out the paper, before anything is shrunk, so that small print keeps its detail. */
async function openPhoto(file: File) {
  const image = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => { throw new ScanError("unreadable"); });
  const photo = resized(image, Math.min(1, Math.sqrt(MAX_PIXELS / (image.width * image.height))));
  image.close();
  const shrink = Math.min(1, SMALL_EDGE / Math.max(photo.width, photo.height));
  // Halving again and again averages the grain away, which one big step would keep.
  let small = photo;
  while (small.width > photo.width * shrink * 2) small = resized(small, 0.5);
  small = resized(small, (photo.width * shrink) / small.width);
  const found = findPaper(pixelsOf(small));
  const whole = () => resized(photo, readingScale(photo.width, photo.height));
  if (!found) return { page: whole(), whole: null };
  const [across, down] = [photo.width / small.width, photo.height / small.height];
  const corners = found.map(({ x, y }) => ({ x: (x + 0.5) * across, y: (y + 0.5) * down })) as typeof found;
  const size = paperSize(corners);
  const scale = readingScale(size.width, size.height);
  const flat = layFlat(pixelsOf(photo), corners, Math.round(size.width * scale), Math.round(size.height * scale));
  const { canvas, context } = newCanvas(flat.width, flat.height);
  const drawn = context.createImageData(flat.width, flat.height);
  drawn.data.set(flat.data);
  context.putImageData(drawn, 0, 0);
  return { page: canvas, whole };
}

/** Letters that were read clearly, in words long enough to mean something. Pages the wrong way up have hardly any. */
function clearLetters(words: Word[]) {
  const count = (list: Word[]) => list.reduce((sum, { text }) => sum + (text.match(/[a-z0-9]/gi)?.length ?? 0), 0);
  const clear = count(words.filter(({ text, confidence }) => confidence >= 80 && /[a-z0-9]{3}/i.test(text)));
  return { clear, share: clear / Math.max(1, count(words)) };
}
/** Fewer clear letters than this, or a smaller share of them, and the page may be the wrong way up. */
const isReadable = ({ clear, share }: ReturnType<typeof clearLetters>) => clear >= 60 && share >= 0.5;

/** Lets the screen update before a heavy step, and stops if the person has moved on. */
async function breathe(signal: AbortSignal) {
  await new Promise((resolve) => setTimeout(resolve, 30));
  signal.throwIfAborted();
}

/** A page to read. `whole` gives the uncut photo, in case the wrong part of it was cut out. */
type Source = { page: HTMLCanvasElement; whole: (() => HTMLCanvasElement) | null };

async function readPictures(sources: Source[], { onProgress, signal, quarterTurns }: Options) {
  onProgress({ stage: "preparing", share: 0 });
  await breathe(signal);
  const { createWorker, PSM } = await import("tesseract.js");
  let pagesDone = 0;
  let passesDone = 0;
  let passesDue = 2;
  let furthest = 0;
  const worker = await createWorker("eng", 1, {
    workerPath: `${FILES}/worker.min.js`,
    corePath: FILES,
    langPath: FILES,
    workerBlobURL: false,
    logger: ({ status, progress }) => {
      if (status !== "recognizing text") return;
      // Extra tries can turn up on the way, and the bar should never go back.
      furthest = Math.max(furthest, (pagesDone + Math.min(1, (passesDone + progress) / passesDue)) / sources.length);
      onProgress({ stage: "reading", share: furthest });
    },
    errorHandler: () => {},
  });
  const stop = () => void worker.terminate();
  signal.addEventListener("abort", stop);

  const read = async (page: number, clean: HTMLCanvasElement, mode: (typeof PSM)[keyof typeof PSM]) => {
    await worker.setParameters({ tessedit_pageseg_mode: mode });
    const { data } = await worker.recognize(clean, {}, { blocks: true, text: false });
    signal.throwIfAborted();
    passesDone++;
    return (data.blocks ?? []).flatMap((block) => block.paragraphs.flatMap((paragraph) => paragraph.lines.flatMap((line) =>
      line.words.map((word): Word => ({ text: word.text, confidence: word.confidence, page, ...word.bbox })))));
  };

  /** Turns, straightens and cleans the page, then takes a first look at it. */
  const attempt = async (page: number, picture: HTMLCanvasElement, turns: number) => {
    await breathe(signal);
    const upright = turns ? turned(picture, turns * 90) : picture;
    const tilt = findTilt(evenOut(greyOf(upright)));
    const straight = tilt ? turned(upright, -tilt) : upright;
    const evened = evenOut(greyOf(straight));
    const bend = findBend(evened);
    await breathe(signal);
    const clean = canvasOf(removeLines(bend ? unbend(evened, bend) : evened));
    const words = await read(page, clean, PSM.SPARSE_TEXT);
    return { turns, straight, bend, clean, words, quality: clearLetters(words) };
  };

  const bestAttempt = async (page: number, picture: HTMLCanvasElement) => {
    if (quarterTurns !== undefined) return attempt(page, picture, quarterTurns);
    const first = isSideways(evenOut(greyOf(picture))) ? 1 : 0;
    let best = await attempt(page, picture, first);
    for (const more of [2, 1, 3]) {
      if (isReadable(best.quality)) break;
      passesDue++;
      const next = await attempt(page, picture, (first + more) % 4);
      if (next.quality.clear > best.quality.clear) best = next;
    }
    return best;
  };

  try {
    const pages: ScannedPage[] = [];
    const words: Word[] = [];
    let turns = quarterTurns ?? 0;
    for (const [page, source] of sources.entries()) {
      passesDone = 0;
      passesDue = 2;
      let best = await bestAttempt(page, source.page);
      if (source.whole && !isReadable(best.quality)) {
        passesDue++;
        const whole = await bestAttempt(page, source.whole());
        if (whole.quality.clear > best.quality.clear) best = whole;
      }
      // Two ways of looking find more than either alone: loose words anywhere, then whole lines.
      const lines = await read(page, best.clean, PSM.SINGLE_COLUMN);
      const { bend, straight } = best;
      words.push(...mergeWords(best.words, lines).map((word) => {
        if (!bend) return word;
        return { ...word, bend: bend((word.x0 + word.x1) / 2, (word.y0 + word.y1) / 2) };
      }));
      pages.push(await pictureOf(straight));
      if (page === 0) turns = best.turns;
      pagesDone++;
    }
    return { pages, words, turns };
  } finally {
    signal.removeEventListener("abort", stop);
    await worker.terminate();
  }
}

async function readPdf(file: File, options: Options): Promise<ScannedBill> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = `${FILES}/pdf.worker.min.mjs`;
  const task = pdfjs.getDocument({ data: await file.arrayBuffer(), wasmUrl: `${FILES}/` });
  try {
    const pdf = await task.promise.catch((error: { name?: string }) => {
      throw new ScanError(error?.name === "PasswordException" ? "locked" : "unreadable");
    });
    const canvases: HTMLCanvasElement[] = [];
    const words: Word[] = [];
    for (let number = 1; number <= Math.min(pdf.numPages, MAX_PAGES); number++) {
      options.signal.throwIfAborted();
      const page = await pdf.getPage(number);
      const natural = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: Math.min(MAX_EDGE / Math.max(natural.width, natural.height), 3) });
      const { canvas } = newCanvas(viewport.width, viewport.height);
      await page.render({ canvas, viewport }).promise;
      canvases.push(canvas);
      const { items } = await page.getTextContent();
      for (const item of items) {
        if (!("str" in item) || !item.str.trim()) continue;
        const [x0, base] = viewport.convertToViewportPoint(item.transform[4], item.transform[5]);
        const height = item.height * viewport.scale;
        words.push({ text: item.str.trim(), confidence: 100, page: number - 1, x0, x1: x0 + item.width * viewport.scale, y0: base - height * 0.8, y1: base + height * 0.2 });
      }
    }
    const morePages = pdf.numPages > MAX_PAGES;
    const letters = words.reduce((sum, word) => sum + (word.text.match(/[\p{L}\p{N}]/gu)?.length ?? 0), 0);
    if (letters < MIN_TEXT || options.quarterTurns !== undefined) return { ...(await readPictures(canvases.map((page) => ({ page, whole: null })), options)), fromPhoto: true, morePages };
    return { pages: await Promise.all(canvases.map(pictureOf)), words, fromPhoto: false, morePages, turns: 0 };
  } finally {
    await task.destroy();
  }
}

/** Reads a bill's text on this device. Throws a ScanError with the reason if it can't. */
export async function readBill(file: File, options: Options): Promise<ScannedBill> {
  options.onProgress({ stage: "opening", share: 0 });
  try {
    if (file.type === "application/pdf") return await readPdf(file, options);
    return { ...(await readPictures([await openPhoto(file)], options)), fromPhoto: true, morePages: false };
  } catch (error) {
    options.signal.throwIfAborted();
    if (error instanceof ScanError) throw error;
    console.error("The bill could not be read", error);
    throw new ScanError("failed");
  }
}
