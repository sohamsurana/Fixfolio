/**
 * Copies the bill scanner's files into public/scanner, so that the browser
 * loads them from this site and never from someone else's. Runs by itself
 * before `npm run dev` and `npm run build`.
 */
import { copyFile, mkdir, stat } from "node:fs/promises";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const target = join(root, "public", "scanner");

const files = [
  "tesseract.js/dist/worker.min.js",
  // One of these three, whichever suits the device.
  "tesseract.js-core/tesseract-core-lstm.wasm.js",
  "tesseract.js-core/tesseract-core-simd-lstm.wasm.js",
  "tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js",
  "@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz",
  "pdfjs-dist/legacy/build/pdf.worker.min.mjs",
  // For scanned pages stored in less common image formats.
  "pdfjs-dist/wasm/jbig2.wasm",
  "pdfjs-dist/wasm/openjpeg.wasm",
  "pdfjs-dist/wasm/qcms_bg.wasm",
];

await mkdir(target, { recursive: true });
await Promise.all(files.map(async (file) => {
  const from = join(root, "node_modules", file);
  const to = join(target, basename(file));
  const [source, copy] = await Promise.all([stat(from).catch(() => null), stat(to).catch(() => null)]);
  if (!source) throw new Error(`${file} is missing. Run "npm install" first.`);
  if (copy?.size !== source.size || copy.mtimeMs < source.mtimeMs) await copyFile(from, to);
}));
