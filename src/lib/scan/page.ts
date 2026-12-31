/**
 * Finds the sheet of paper in a photo and lays it flat, as if it had been
 * scanned from straight above. Works on plain arrays, so it runs the same anywhere.
 */
export type Point = { x: number; y: number };
/** Top left, top right, bottom right and bottom left. */
export type Corners = [Point, Point, Point, Point];
export type Picture = { data: Uint8ClampedArray; width: number; height: number };

/** Paper smaller than this share of the photo is more likely to be something else. */
const MIN_SHARE = 0.1;
/** How much brightness may change from one spot to the next on the same sheet. Shadows need more, faint edges less. */
const STEPS = [3, 5, 8, 12, 18];

const cross = (o: Point, a: Point, b: Point) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
const areaOf = (shape: Point[]) => Math.abs(shape.reduce((sum, a, i) => {
  const b = shape[(i + 1) % shape.length];
  return sum + a.x * b.y - b.x * a.y;
}, 0)) / 2;

/** Rubs out print: each spot takes the brightest value near it, and edges then go back to where they were. */
function withoutInk({ data, width, height }: Picture, radius: number) {
  const channels = [0, 1, 2].map((channel) => {
    let plane = new Float32Array(width * height);
    for (let i = 0; i < plane.length; i++) plane[i] = data[i * 4 + channel];
    for (const pick of [Math.max, Math.min]) {
      for (const [along, across, stride, jump] of [[width, height, 1, width], [height, width, width, 1]]) {
        const next = new Float32Array(plane.length);
        for (let line = 0; line < across; line++) {
          for (let i = 0; i < along; i++) {
            let value = plane[line * jump + i * stride];
            for (let near = Math.max(0, i - radius); near <= Math.min(along - 1, i + radius); near++) value = pick(value, plane[line * jump + near * stride]);
            next[line * jump + i * stride] = value;
          }
        }
        plane = next;
      }
    }
    return plane;
  });
  return channels;
}

/** Everything that can be reached from a spot without crossing an edge. */
function spread(planes: Float32Array[], width: number, height: number, start: number, step: number, seen: Uint8Array) {
  const area: number[] = [start];
  seen[start] = 1;
  for (let next = 0; next < area.length; next++) {
    const at = area[next];
    const x = at % width;
    for (const to of [x > 0 ? at - 1 : -1, x < width - 1 ? at + 1 : -1, at - width, at + width]) {
      if (to < 0 || to >= width * height || seen[to]) continue;
      if (planes.some((plane) => Math.abs(plane[to] - plane[at]) > step)) continue;
      seen[to] = 1;
      area.push(to);
    }
  }
  return area;
}

function hullOf(area: number[], width: number): Point[] {
  const ends = new Map<number, [number, number]>();
  for (const at of area) {
    const x = at % width;
    const y = (at - x) / width;
    const row = ends.get(y);
    if (!row) ends.set(y, [x, x]);
    else { row[0] = Math.min(row[0], x); row[1] = Math.max(row[1], x); }
  }
  const points = [...ends].flatMap(([y, [left, right]]) => [{ x: left, y }, { x: right, y }]).sort((a, b) => a.x - b.x || a.y - b.y);
  const half = (list: Point[]) => {
    const side: Point[] = [];
    for (const point of list) {
      while (side.length > 1 && cross(side[side.length - 2], side[side.length - 1], point) <= 0) side.pop();
      side.push(point);
    }
    return side.slice(0, -1);
  };
  return [...half(points), ...half(points.reverse())];
}

/** Drops the side whose loss changes the shape least, until four are left. */
function fourSides(hull: Point[]): Point[] | null {
  const shape = [...hull];
  while (shape.length > 4) {
    let best: { index: number; point: Point; cost: number } | null = null;
    for (let i = 0; i < shape.length; i++) {
      const [before, a, b, after] = [0, 1, 2, 3].map((offset) => shape[(i + offset) % shape.length]);
      const [ux, uy, vx, vy] = [a.x - before.x, a.y - before.y, b.x - after.x, b.y - after.y];
      const turn = ux * vy - uy * vx;
      if (Math.abs(turn) < 1e-6) continue;
      const far = ((after.x - before.x) * vy - (after.y - before.y) * vx) / turn;
      if (far < 1) continue;
      const point = { x: before.x + ux * far, y: before.y + uy * far };
      const cost = areaOf([a, point, b]);
      if (!best || cost < best.cost) best = { index: i, point, cost };
    }
    if (!best) return null;
    const { index, point } = best;
    const first = (index + 1) % shape.length;
    const second = (index + 2) % shape.length;
    shape[first] = point;
    shape.splice(second, 1);
  }
  return shape.length === 4 ? shape : null;
}

function inOrder(shape: Point[]): Corners {
  const middle = { x: shape.reduce((sum, p) => sum + p.x, 0) / 4, y: shape.reduce((sum, p) => sum + p.y, 0) / 4 };
  const round = [...shape].sort((a, b) => Math.atan2(a.y - middle.y, a.x - middle.x) - Math.atan2(b.y - middle.y, b.x - middle.x));
  const first = round.reduce((best, p, i) => (p.x + p.y < round[best].x + round[best].y ? i : best), 0);
  return [0, 1, 2, 3].map((i) => round[(first + i) % 4]) as Corners;
}

const looksLikePaper = (shape: Point[]) => shape.every((corner, i) => {
  const a = shape[(i + 3) % 4];
  const b = shape[(i + 1) % 4];
  const [ax, ay, bx, by] = [a.x - corner.x, a.y - corner.y, b.x - corner.x, b.y - corner.y];
  return Math.abs(ax * bx + ay * by) / (Math.hypot(ax, ay) * Math.hypot(bx, by) || 1) < 0.5;
});

/**
 * The corners of the paper in a small copy of a photo, about 400 pixels long.
 * Null when it isn't clear, such as white paper on a white table: then the
 * whole photo should be read, because a wrong cut would lose part of the bill.
 */
export function findPaper(picture: Picture): Corners | null {
  const { data, width, height } = picture;
  const channels = withoutInk(picture, Math.max(2, Math.round(Math.max(width, height) / 130)));
  const brightness = (at: number) => channels[0][at] * 0.299 + channels[1][at] * 0.587 + channels[2][at] * 0.114;
  const tint = (at: number) => {
    const sum = channels[0][at] + channels[1][at] + channels[2][at] + 1;
    return [channels[0][at] / sum, channels[2][at] / sum];
  };
  const printed = (at: number) => data[at * 4 + 1] < channels[1][at] * 0.86;
  // A shadow changes how bright the paper is, but hardly its colour, so both are tried.
  const colours = [0, 2].map((channel) => channels[channel].map((value, at) => (value / (channels[0][at] + channels[1][at] + channels[2][at] + 1)) * 400));
  let best: { corners: Corners; score: number } | null = null;

  for (const [planes, step] of [channels, colours].flatMap((kind) => STEPS.map((step) => [kind, step] as const))) {
    const seen = new Uint8Array(width * height);
    for (const v of [0.5, 0.35, 0.65, 0.2, 0.8]) {
      for (const u of [0.5, 0.35, 0.65, 0.2, 0.8]) {
        const start = Math.round(v * height) * width + Math.round(u * width);
        if (seen[start]) continue;
        const area = spread(planes, width, height, start, step, seen);
        if (area.length < width * height * MIN_SHARE) continue;
        const hull = hullOf(area, width);
        const shape = fourSides(hull);
        if (!shape || !looksLikePaper(shape)) continue;
        const size = areaOf(shape);
        const solid = area.length / size;
        if (size > width * height * 0.95 || solid < 0.85) continue;
        const inside = new Uint8Array(width * height);
        for (const at of area) inside[at] = 1;
        const corners = inOrder(shape);
        const usual = area.map(brightness).sort((a, b) => a - b)[area.length >> 1];
        const tints = area.map(tint);
        const own = [0, 1].map((i) => tints.reduce((sum, t) => sum + t[i], 0) / tints.length);

        // Paper is brighter than what it lies on, along nearly all of its edge.
        let edge = 0;
        let brighter = 0;
        let alike = 0;
        let print = 0;
        const middle = { x: corners.reduce((sum, p) => sum + p.x, 0) / 4, y: corners.reduce((sum, p) => sum + p.y, 0) / 4 };
        corners.forEach((from, i) => {
          const to = corners[(i + 1) % 4];
          for (let part = 0.04; part < 0.97; part += 0.02) {
            const x = from.x + (to.x - from.x) * part;
            const y = from.y + (to.y - from.y) * part;
            const length = Math.hypot(x - middle.x, y - middle.y);
            const [dx, dy] = [(x - middle.x) / length, (y - middle.y) / length];
            const spot = (away: number) => {
              const [px, py] = [Math.round(x + dx * away), Math.round(y + dy * away)];
              return px < 0 || py < 0 || px >= width || py >= height ? -1 : py * width + px;
            };
            const outer = spot(8);
            const inner = spot(-8);
            if (outer < 0 || inner < 0) continue;
            edge++;
            if (brightness(inner) > brightness(outer) * 1.08) brighter++;
            const [a, b] = tint(outer);
            if (Math.hypot(a - own[0], b - own[1]) < 0.018) {
              alike++;
              // Print just past the edge means that the "edge" is a shadow or a fold across the bill.
              for (let away = 5; away < 30; away++) { const at = spot(away); if (at >= 0 && !inside[at] && printed(at)) { print++; break; } }
            }
          }
        });
        if (edge > 0 && brighter / edge < 0.75) continue;
        if (alike > 0 && print / edge > 0.12) continue;
        const score = size * solid ** 4 * (usual / 255 + 0.3) * (edge > 0 ? brighter / edge : 1);
        if (!best || score > best.score) best = { corners, score };
      }
    }
  }
  return best?.corners ?? null;
}

const between = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** The size that the paper has in the photo, once laid flat. */
export const paperSize = ([a, b, c, d]: Corners) => ({ width: (between(a, b) + between(d, c)) / 2, height: (between(a, d) + between(b, c)) / 2 });

/** Draws the paper alone, straight and square, at the given size. */
export function layFlat({ data, width, height }: Picture, [a, b, c, d]: Corners, wide: number, tall: number): Picture {
  // The usual formula for looking at a flat square from an angle.
  const [dx1, dx2, dy1, dy2] = [b.x - c.x, d.x - c.x, b.y - c.y, d.y - c.y];
  const [sx, sy] = [a.x - b.x + c.x - d.x, a.y - b.y + c.y - d.y];
  const whole = dx1 * dy2 - dx2 * dy1;
  const g = (sx * dy2 - dx2 * sy) / whole;
  const h = (dx1 * sy - sx * dy1) / whole;
  const result = new Uint8ClampedArray(wide * tall * 4);
  for (let y = 0; y < tall; y++) {
    const v = (y + 0.5) / tall;
    for (let x = 0; x < wide; x++) {
      const u = (x + 0.5) / wide;
      const depth = g * u + h * v + 1;
      const px = Math.min(width - 1.001, Math.max(0, ((b.x - a.x + g * b.x) * u + (d.x - a.x + h * d.x) * v + a.x) / depth - 0.5));
      const py = Math.min(height - 1.001, Math.max(0, ((b.y - a.y + g * b.y) * u + (d.y - a.y + h * d.y) * v + a.y) / depth - 0.5));
      const left = px | 0;
      const top = py | 0;
      const [fx, fy] = [px - left, py - top];
      const from = (top * width + left) * 4;
      const below = from + width * 4;
      const to = (y * wide + x) * 4;
      for (let i = 0; i < 3; i++) {
        result[to + i] = (data[from + i] * (1 - fx) + data[from + 4 + i] * fx) * (1 - fy) + (data[below + i] * (1 - fx) + data[below + 4 + i] * fx) * fy;
      }
      result[to + 3] = 255;
    }
  }
  return { data: result, width: wide, height: tall };
}
