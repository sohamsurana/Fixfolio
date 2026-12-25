"use client";

import { useState } from "react";
import { formatINR } from "@/lib/format";

type Month = { key: string; short: string; long: string; amount: number };

/** The next round number at or above a value: 1, 2 or 5 followed by zeros. */
function roundUp(value: number) {
  const unit = 10 ** Math.floor(Math.log10(value));
  return ([1, 2, 5, 10].find((step) => step * unit >= value) ?? 10) * unit;
}

const compact = new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 });

export function MonthChart({ months, labels }: { months: Month[]; labels: { title: string; table: string; month: string; amount: string } }) {
  const [active, setActive] = useState<number | null>(null);
  const top = roundUp(Math.max(...months.map((month) => month.amount)));
  const shown = active === null ? null : months[active];

  return (
    <div>
      <div className="relative" onPointerLeave={() => setActive(null)}>
        <div className="relative ml-11 h-40">
          {[1, 0.5, 0].map((share) => (
            <div key={share} className="absolute inset-x-0 border-t border-slate-200" style={{ bottom: `${share * 100}%` }}>
              <span className="absolute -left-11 w-9 -translate-y-1/2 text-right text-xs tabular-nums text-muted-foreground">
                {share === 0 ? "₹0" : `₹${compact.format(top * share)}`}
              </span>
            </div>
          ))}
          <div role="group" aria-label={labels.title} className="absolute inset-0 grid grid-cols-12">
            {months.map((month, index) => (
              <button
                key={month.key}
                type="button"
                aria-label={`${month.long}: ${formatINR(month.amount)}`}
                onPointerEnter={() => setActive(index)}
                onFocus={() => setActive(index)}
                onBlur={() => setActive(null)}
                onClick={() => setActive(index)}
                className="flex items-end justify-center rounded-sm"
              >
                <span
                  className="w-[60%] max-w-6 rounded-t-[4px] bg-chart-1 transition-opacity"
                  style={{ height: `${(month.amount / top) * 100}%`, opacity: active === null || active === index ? 1 : 0.4 }}
                />
              </button>
            ))}
          </div>
          {shown && active !== null && (
            <div
              className="pointer-events-none absolute -top-2 z-10 whitespace-nowrap rounded-md bg-foreground px-2.5 py-1.5 text-xs text-card shadow-lg"
              style={active < 6 ? { left: `${((active + 1) / 12) * 100}%` } : { right: `${((12 - active) / 12) * 100}%` }}
            >
              {shown.long}<span className="ml-2 font-semibold tabular-nums">{formatINR(shown.amount)}</span>
            </div>
          )}
        </div>
        <div className="ml-11 mt-1.5 grid grid-cols-12 text-center text-xs text-muted-foreground" aria-hidden>
          {months.map((month, index) => <span key={month.key} className={index % 2 ? "max-sm:invisible" : undefined}>{month.short}</span>)}
        </div>
      </div>
      <details className="mt-3 text-sm">
        <summary className="w-fit py-1.5 text-muted-foreground hover:text-foreground">{labels.table}</summary>
        <table className="mt-1 w-full max-w-xs text-left tabular-nums">
          <thead className="text-muted-foreground"><tr className="border-b"><th className="py-1.5 font-normal">{labels.month}</th><th className="py-1.5 text-right font-normal">{labels.amount}</th></tr></thead>
          <tbody className="divide-y">
            {months.map((month) => <tr key={month.key}><td className="py-1.5">{month.long}</td><td className="py-1.5 text-right">{formatINR(month.amount)}</td></tr>)}
          </tbody>
        </table>
      </details>
    </div>
  );
}
