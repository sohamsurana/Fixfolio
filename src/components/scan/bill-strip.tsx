import type { ScannedPage } from "@/lib/scan/read-file";
import type { Place } from "@/lib/scan/types";
import { cn } from "@/lib/utils";

const HEIGHT_REM = 1.75;

/** The very spot on the bill that a detail came from, so it can be compared without hunting for it. */
export function BillStrip({ page, place, label, className }: { page: ScannedPage; place: Place; label: string; className?: string }) {
  // A little paper around the text, so that no letter is cut.
  const space = (place.bottom - place.top) * 0.35;
  const sideSpace = (space * page.height) / page.width;
  const left = Math.max(0, place.left - sideSpace);
  const right = Math.min(1, place.right + sideSpace);
  const top = Math.max(0, place.top - space);
  const bottom = Math.min(1, place.bottom + space);
  const width = right - left;
  const height = bottom - top;
  const ratio = (width * page.width) / (height * page.height);
  const position = (start: number, size: number) => (size >= 1 ? 0 : (start / (1 - size)) * 100);
  return (
    <span
      role="img"
      aria-label={label}
      className={cn("block max-w-full rounded-sm border bg-card", className)}
      style={{
        width: `${HEIGHT_REM * ratio}rem`,
        aspectRatio: ratio,
        backgroundImage: `url(${page.image})`,
        backgroundSize: `${100 / width}% ${100 / height}%`,
        backgroundPosition: `${position(left, width)}% ${position(top, height)}%`,
      }}
    />
  );
}
