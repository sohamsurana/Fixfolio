/**
 * Gets a photo of a bill ready for reading: finds how far it is tilted, evens
 * out shadows and takes away table lines, which are easily read as letters.
 * Works on plain arrays of grey values, so it runs the same anywhere.
 */
export type Grey = { data: Uint8Array | Uint8ClampedArray; width: number; height: number };

export function toGrey(rgba: Uint8ClampedArray, width: number, height: number): Grey {
  const data = new Uint8ClampedArray(width * height);
  for (let i = 0, j = 0; i < data.length; i++, j += 4) data[i] = rgba[j] * 0.299 + rgba[j + 1] * 0.587 + rgba[j + 2] * 0.114;
  return { data, width, height };
}

/** Each pixel compared with the brightness around it: paper becomes white and ink stays dark, even in a shadow. */
export function evenOut({ data, width, height }: Grey): Grey {
  const radius = Math.max(12, Math.round(Math.max(width, height) / 50));
  const stride = width + 1;
  const sums = new Float64Array(stride * (height + 1));
  for (let y = 0; y < height; y++) {
    let row = 0;
    for (let x = 0; x < width; x++) {
      row += data[y * width + x];
      sums[(y + 1) * stride + x + 1] = sums[y * stride + x + 1] + row;
    }
  }
  const result = new Uint8ClampedArray(data.length);
  for (let y = 0; y < height; y++) {
    const top = Math.max(0, y - radius);
    const bottom = Math.min(height, y + radius + 1);
    for (let x = 0; x < width; x++) {
      const left = Math.max(0, x - radius);
      const right = Math.min(width, x + radius + 1);
      const sum = sums[bottom * stride + right] - sums[top * stride + right] - sums[bottom * stride + left] + sums[top * stride + left];
      const mean = sum / ((bottom - top) * (right - left));
      // A little above 1, so that paper ends up fully white and its grain disappears.
      result[y * width + x] = mean > 0 ? (data[y * width + x] / mean) * 275 : 255;
    }
  }
  return { data: darken(result), width, height };
}

/** Faded print, as on old till receipts, is made as dark as fresh print. */
function darken(data: Uint8ClampedArray) {
  const counts = new Uint32Array(256);
  for (const value of data) counts[value]++;
  let ink = 0;
  for (let seen = counts[0]; ink < 255 && seen < data.length * 0.01; seen += counts[ink]) ink++;
  const boost = Math.min(3, 200 / (255 - Math.min(ink, 254)));
  if (boost > 1) for (let i = 0; i < data.length; i++) data[i] = 255 - (255 - data[i]) * boost;
  return data;
}

const INK = 170;
/** Printed table lines are thin, so they come out paler than letters. */
const LINE_INK = 210;
const MAX_TILT = 30;

/** Where the ink is, thinned out to what is needed for finding lines of text. */
function inkSpots({ data, width, height }: Grey) {
  const step = Math.max(1, Math.floor(Math.min(width, height) / 700));
  const points: number[] = [];
  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) if (data[y * width + x] < INK) points.push(x / step, y / step);
  }
  return { points, step };
}

/** How sharply ink and gaps take turns down the page, once each spot has moved up by `shift`. */
function lineScore(points: number[], tall: number, room: number, shift: (x: number, y: number) => number) {
  const lines = new Uint32Array(Math.ceil(tall) + room * 2 + 2);
  for (let i = 0; i < points.length; i += 2) {
    const line = Math.round(points[i + 1] - shift(points[i], points[i + 1])) + room;
    if (line >= 0 && line < lines.length) lines[line]++;
  }
  let sum = 0;
  for (let i = 1; i < lines.length; i++) sum += (lines[i] - lines[i - 1]) ** 2;
  return sum;
}

const MIN_POINTS = 400;

/** Degrees that the lines of text run downhill to the right. Lines of text stand out most when the page is straight. */
export function findTilt(evened: Grey): number {
  const { points, step } = inkSpots(evened);
  if (points.length < MIN_POINTS) return 0;
  const score = (degrees: number) => {
    const slope = Math.tan((degrees * Math.PI) / 180);
    return lineScore(points, evened.height / step, Math.ceil(Math.abs(slope) * (evened.width / step)) + 1, (x) => x * slope);
  };
  const best = (from: number, to: number, by: number) => {
    let winner = 0;
    let top = score(0);
    for (let degrees = from; degrees <= to + 1e-9; degrees += by) {
      const value = score(degrees);
      if (value > top) { top = value; winner = degrees; }
    }
    return winner;
  };
  const rough = best(-MAX_TILT, MAX_TILT, 0.5);
  return Math.round(best(rough - 0.5, rough + 0.5, 0.1) * 10) / 10;
}

/** Whether the text runs up or down the page instead of across it. */
export function isSideways(evened: Grey): boolean {
  const { points, step } = inkSpots(removeLines(evened));
  if (points.length < MIN_POINTS) return false;
  const swapped = points.map((_, i) => points[i % 2 ? i - 1 : i + 1]);
  const strength = (spots: number[], tall: number, wide: number) => {
    let top = 0;
    for (let degrees = -6; degrees <= 6; degrees += 0.5) {
      const slope = Math.tan((degrees * Math.PI) / 180);
      top = Math.max(top, lineScore(spots, tall, Math.ceil(Math.abs(slope) * wide) + 1, (x) => x * slope));
    }
    return top;
  };
  const [wide, tall] = [evened.width / step, evened.height / step];
  return strength(swapped, wide, tall) > strength(points, tall, wide) * 1.15;
}

/** How far each spot of a curled page sits below where it would be on a flat one, in pixels. */
export type Bend = (x: number, y: number) => number;

/** Finds the curve of the text lines on paper that doesn't lie flat. Null when they are straight enough. */
export function findBend(evened: Grey): Bend | null {
  const { points, step } = inkSpots(evened);
  if (points.length < MIN_POINTS) return null;
  const [wide, tall] = [evened.width / step, evened.height / step];
  const reach = wide * 0.05;
  // An arch, a slope, and how much each of them changes from top to bottom.
  const size = [0, 0, 0, 0];
  const shift = (x: number, y: number) => {
    const u = (2 * x) / wide - 1;
    const v = (2 * y) / tall - 1;
    return (size[0] + size[2] * v) * (1 - u * u) + (size[1] + size[3] * v) * u;
  };
  const score = () => lineScore(points, tall, Math.ceil(reach * 4), shift);
  const flat = score();
  let top = flat;
  for (const [range, by] of [[reach, 2], [reach, 2], [3, 0.5]]) {
    for (let i = 0; i < size.length; i++) {
      const start = size[i];
      let winner = start;
      for (let change = -range; change <= range; change += by) {
        size[i] = start + change;
        const value = score();
        if (value > top) { top = value; winner = size[i]; }
      }
      size[i] = winner;
    }
  }
  // Bending a flat page would do harm, so the gain has to be clear.
  if (top < flat * 1.15 || size.every((amount) => Math.abs(amount) < 2)) return null;
  return (x, y) => shift(x / step, y / step) * step;
}

/** Draws a curled page again with its lines straight. */
export function unbend({ data, width, height }: Grey, bend: Bend): Grey {
  const result = new Uint8ClampedArray(data.length).fill(255);
  for (let x = 0; x < width; x++) {
    for (let y = 0; y < height; y++) {
      const from = y + bend(x, y);
      const above = Math.floor(from);
      if (above < 0 || above >= height - 1) continue;
      const part = from - above;
      result[y * width + x] = data[above * width + x] * (1 - part) + data[(above + 1) * width + x] * part;
    }
  }
  return { data: result, width, height };
}

/** Paints over long thin lines. Letters are far shorter, and solid blocks are far thicker. */
export function removeLines({ data, width, height }: Grey): Grey {
  const result = new Uint8ClampedArray(data);
  const thickest = Math.max(4, Math.round(width / 160));
  const sweep = (long: number, short: number, at: (along: number, across: number) => number, shortest: number) => {
    const lines: [number, number, number][] = [];
    for (let across = 0; across < short; across++) {
      let start = -1;
      let gap = 0;
      for (let along = 0; along <= long; along++) {
        const dark = along < long && data[at(along, across)] < LINE_INK;
        if (dark) { if (start < 0) start = along; gap = 0; }
        else if (start >= 0 && (++gap > 2 || along === long)) {
          if (along - gap - start >= shortest) lines.push([across, start, along - gap]);
          start = -1;
          gap = 0;
        }
      }
    }
    for (const [across, start, end] of lines) {
      for (let along = Math.max(0, start - 2); along <= Math.min(long - 1, end + 2); along++) {
        let from = across;
        let to = across;
        while (from > 0 && across - from <= thickest && data[at(along, from - 1)] < 240) from--;
        while (to < short - 1 && to - across <= thickest && data[at(along, to + 1)] < 240) to++;
        // Where a letter touches the line, or a block is solid, only the line itself goes.
        if (to - from > thickest) { from = across; to = across; }
        for (let i = from; i <= to; i++) result[at(along, i)] = 255;
      }
    }
  };
  sweep(width, height, (x, y) => y * width + x, Math.round(width / 14));
  sweep(height, width, (y, x) => y * width + x, Math.round(width / 22));
  return { data: result, width, height };
}
