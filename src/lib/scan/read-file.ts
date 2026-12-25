import { evenOut, findTilt, removeLines, toGrey, type Grey } from "./image";
import { mergeWords } from "./layout";
import type { PageSize, Word } from "./types";

/** Runs only in the browser. The bill's pages and text stay in this tab. */
const FILES = "/scanner";
const MAX_PAGES = 3;
/** Enough detail for small print, without running a phone out of memory. */
const MAX_EDGE = 2400;
const MIN_WIDTH = 1200;
/** A PDF with less text than this is a scan, so its pages are read as pictures. */
const MIN_TEXT = 40;

export type ScannedPage = PageSize & { image: string };
export type ScannedBill = { pages: ScannedPage[]; words: Word[]; fromPhoto: boolean; morePages: boolean };
export type ScanProgress = { stage: "opening" | "preparing" | "reading"; share: number };
export type ScanProblem = "unreadable" | "locked" | "failed";
export class ScanError extends Error {
  constructor(readonly problem: ScanProblem) { super(problem); }
}

type Options = { onProgress: (progress: ScanProgress) => void; signal: AbortSignal; quarterTurns?: number };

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

/** Draws a picture again, turned by some degrees around its middle. */
function turned(source: HTMLCanvasElement, degrees: number) {
  const quarter = degrees % 180 === 90 || degrees % 180 === -90;
  const { canvas, context } = newCanvas(quarter ? source.height : source.width, quarter ? source.width : source.height);
  context.translate(canvas.width / 2, canvas.height / 2);
  context.rotate((degrees * Math.PI) / 180);
  context.drawImage(source, -source.width / 2, -source.height / 2);
  return canvas;
}

const greyOf = (canvas: HTMLCanvasElement) =>
  toGrey(canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);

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

async function openPhoto(file: File) {
  const image = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => { throw new ScanError("unreadable"); });
  const largest = Math.max(image.width, image.height);
  const scale = Math.min(MAX_EDGE / largest, Math.max(1, MIN_WIDTH / image.width));
  const { canvas, context } = newCanvas(image.width * scale, image.height * scale);
  context.imageSmoothingQuality = "high";
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  return canvas;
}

/** Lets the screen update before a heavy step, and stops if the person has moved on. */
async function breathe(signal: AbortSignal) {
  await new Promise((resolve) => setTimeout(resolve, 30));
  signal.throwIfAborted();
}

async function readPictures(canvases: HTMLCanvasElement[], { onProgress, signal, quarterTurns = 0 }: Options) {
  onProgress({ stage: "preparing", share: 0 });
  await breathe(signal);
  const { createWorker, PSM } = await import("tesseract.js");
  let done = 0;
  const passes = [PSM.SPARSE_TEXT, PSM.SINGLE_COLUMN];
  const worker = await createWorker("eng", 1, {
    workerPath: `${FILES}/worker.min.js`,
    corePath: FILES,
    langPath: FILES,
    workerBlobURL: false,
    logger: ({ status, progress }) => {
      if (status === "recognizing text") onProgress({ stage: "reading", share: (done + progress) / (canvases.length * passes.length) });
    },
    errorHandler: () => {},
  });
  const stop = () => void worker.terminate();
  signal.addEventListener("abort", stop);
  try {
    const pages: ScannedPage[] = [];
    const words: Word[] = [];
    for (const [page, original] of canvases.entries()) {
      await breathe(signal);
      const upright = quarterTurns ? turned(original, quarterTurns * 90) : original;
      const tilt = findTilt(evenOut(greyOf(upright)));
      const straight = tilt ? turned(upright, -tilt) : upright;
      await breathe(signal);
      const clean = canvasOf(removeLines(evenOut(greyOf(straight))));
      // Two ways of looking find more than either alone: loose words anywhere, then whole lines.
      const readings: Word[][] = [];
      for (const pass of passes) {
        await worker.setParameters({ tessedit_pageseg_mode: pass });
        const { data } = await worker.recognize(clean, {}, { blocks: true, text: false });
        signal.throwIfAborted();
        done++;
        readings.push((data.blocks ?? []).flatMap((block) => block.paragraphs.flatMap((paragraph) => paragraph.lines.flatMap((line) =>
          line.words.map((word) => ({ text: word.text, confidence: word.confidence, page, ...word.bbox }))))));
      }
      words.push(...mergeWords(...readings));
      pages.push(await pictureOf(straight));
    }
    return { pages, words };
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
    if (letters < MIN_TEXT || options.quarterTurns) return { ...(await readPictures(canvases, options)), fromPhoto: true, morePages };
    return { pages: await Promise.all(canvases.map(pictureOf)), words, fromPhoto: false, morePages };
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
