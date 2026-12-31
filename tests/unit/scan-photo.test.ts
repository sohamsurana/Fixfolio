import { describe, expect, it } from "vitest";
import { evenOut, findBend, findTilt, isSideways, type Grey } from "@/lib/scan/image";
import { findPaper, layFlat, type Picture, type Point } from "@/lib/scan/page";

/** Whether a spot is on a line of made-up words. */
const onText = (x: number, y: number) => {
  const line = Math.floor(y / 40);
  return x > 60 && x < 540 && y > 60 && y < 700 && y % 40 < 12 && (x + line * 13) % 9 < 5 && (x + line * 37) % 70 < 55;
};
const page = (ink: (x: number, y: number) => boolean, width = 600, height = 800): Grey => {
  const data = new Uint8ClampedArray(width * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) data[y * width + x] = ink(x, y) ? 40 : 230;
  return evenOut({ data, width, height });
};

/** Paper with print on a table, with a shadow over its right half if asked. */
function photo(corners: Point[], table: [number, number, number], shadow = 1): Picture {
  const [width, height] = [300, 400];
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const inside = corners.every((a, i) => {
        const b = corners[(i + 1) % 4];
        return (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x) >= 0;
      });
      const colour = !inside ? table : y % 14 < 3 && x % 5 < 3 && x > 95 && x < 205 && y > 90 && y < 250 ? [60, 60, 60] : [235, 230, 220];
      colour.forEach((value, i) => { data[(y * width + x) * 4 + i] = value * (x > 150 ? shadow : 1); });
      data[(y * width + x) * 4 + 3] = 255;
    }
  }
  return { data, width, height };
}

describe("finding the paper", () => {
  const corners = [{ x: 70, y: 50 }, { x: 230, y: 60 }, { x: 250, y: 350 }, { x: 50, y: 340 }];
  const expectCorners = (found: Point[] | null) => {
    expect(found).not.toBeNull();
    found!.forEach((point, i) => expect(Math.hypot(point.x - corners[i].x, point.y - corners[i].y)).toBeLessThan(6));
  };
  it("finds it on a table, also with a hard shadow across it", () => {
    expectCorners(findPaper(photo(corners, [120, 80, 50])));
    expectCorners(findPaper(photo(corners, [120, 80, 50], 0.5)));
  });
  it("leaves the photo whole when the edge can't be seen", () => {
    expect(findPaper(photo(corners, [235, 230, 220]))).toBeNull();
    // Half of the bill is in shadow, and cutting there would lose it.
    expect(findPaper(photo(corners, [235, 230, 220], 0.5))).toBeNull();
  });
  it("lays it flat", () => {
    const flat = layFlat(photo(corners, [120, 80, 50]), corners as [Point, Point, Point, Point], 160, 290);
    const at = (x: number, y: number) => flat.data[(y * 160 + x) * 4 + 2];
    expect([at(3, 3), at(156, 3), at(156, 286), at(3, 286)].every((blue) => blue > 200)).toBe(true);
  });
});

describe("straightening", () => {
  it("measures a steep tilt", () => {
    const slope = Math.tan((14 * Math.PI) / 180);
    expect(findTilt(page((x, y) => onText(x, y - x * slope + 100)))).toBeCloseTo(14, 0);
  });
  it("knows sideways text from upright text", () => {
    expect(isSideways(page(onText))).toBe(false);
    expect(isSideways(page((x, y) => onText(y, x), 800, 600))).toBe(true);
  });
  it("follows curled lines, and leaves flat ones alone", () => {
    expect(findBend(page(onText))).toBeNull();
    const arch = (x: number) => 15 * (1 - ((2 * x) / 600 - 1) ** 2);
    const bend = findBend(page((x, y) => onText(x, y - arch(x))))!;
    expect(bend(300, 400) - bend(80, 400)).toBeCloseTo(arch(300) - arch(80), -1);
  });
});
