"use client";

import { useEffect, useRef } from "react";
import { fill } from "@/i18n";
import type { ScannedPage } from "@/lib/scan/read-file";
import type { Place } from "@/lib/scan/types";

/** The whole bill, with a frame around the detail that is being checked. */
export function BillView({ pages, place, pageLabel }: { pages: ScannedPage[]; place: Place | null; pageLabel: string }) {
  const box = useRef<HTMLDivElement>(null);
  const mark = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!place || !box.current || !mark.current) return;
    // Scrolls only inside this box. Moving the page itself would pull the form away from the person typing.
    const area = box.current.getBoundingClientRect();
    const spot = mark.current.getBoundingClientRect();
    if (spot.top >= area.top + 24 && spot.bottom <= area.bottom - 24) return;
    box.current.scrollTo({ top: box.current.scrollTop + spot.top - area.top - area.height / 3 });
  }, [place]);

  return (
    <div ref={box} tabIndex={0} role="group" aria-label={fill(pageLabel, { page: 1 })} className="max-h-[inherit] space-y-2 overflow-auto rounded-lg border bg-slate-200 p-2">
      {pages.map((page, index) => (
        <div key={page.image} className="relative">
          {/* eslint-disable-next-line @next/next/no-img-element -- a picture made on this device, so there is nothing to optimise */}
          <img src={page.image} width={page.width} height={page.height} alt={fill(pageLabel, { page: index + 1 })} className="h-auto w-full bg-white" />
          {place?.page === index && (
            <span
              ref={mark}
              aria-hidden
              className="pointer-events-none absolute rounded-sm bg-[#2563eb]/15 outline-2 outline-offset-2 outline-[#2563eb]"
              style={{ left: `${place.left * 100}%`, top: `${place.top * 100}%`, width: `${(place.right - place.left) * 100}%`, height: `${(place.bottom - place.top) * 100}%` }}
            />
          )}
        </div>
      ))}
    </div>
  );
}
