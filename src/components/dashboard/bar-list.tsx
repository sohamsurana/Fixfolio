import type { Bar } from "@/lib/dashboard/summary";

/** Ranked bars with every value written out, so the chart is readable without colour or hovering. */
export function BarList({ bars, format }: { bars: Bar[]; format: (value: number) => string }) {
  const max = Math.max(...bars.map((bar) => bar.value));
  return (
    <ul className="space-y-3.5">
      {bars.map((bar) => (
        <li key={bar.key}>
          <div className="flex items-baseline justify-between gap-4 text-sm">
            <span className="min-w-0">{bar.label}</span>
            <span className="font-medium tabular-nums">{format(bar.value)}</span>
          </div>
          <div className="mt-1.5 h-2 rounded-r-[4px] bg-chart-1" style={{ width: `${Math.max(1, (bar.value / max) * 100)}%` }} />
        </li>
      ))}
    </ul>
  );
}
