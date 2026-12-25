"use client";

import { AirVent, BadgeCheck, Droplets, Refrigerator, type LucideIcon } from "lucide-react";
import { Tabs } from "radix-ui";
import { Badge } from "@/components/ui/badge";
import type { Messages } from "@/i18n";
import { formatDate, formatINR } from "@/lib/format";

type Entry = { date: string; text: string; amount: number; verified?: boolean };
type Example = {
  id: string;
  name: string;
  detail: string;
  icon: LucideIcon;
  warranty: { state: "active" | "ended"; date: string } | { state: "unknown" };
  entries: Entry[];
};

const examples: Example[] = [
  {
    id: "ac",
    name: "Bedroom AC",
    detail: "1.5 ton split",
    icon: AirVent,
    warranty: { state: "active", date: "2033-03-13" },
    entries: [
      { date: "2023-03-14", text: "Bought, bill saved", amount: 38490 },
      { date: "2024-04-22", text: "Routine service", amount: 599 },
      { date: "2025-06-09", text: "Capacitor replaced", amount: 1250, verified: true },
      { date: "2026-04-18", text: "Routine service", amount: 649 },
    ],
  },
  {
    id: "fridge",
    name: "Fridge",
    detail: "260 litre double door",
    icon: Refrigerator,
    warranty: { state: "ended", date: "2022-11-01" },
    entries: [
      { date: "2021-11-02", text: "Bought, bill saved", amount: 27990 },
      { date: "2025-08-16", text: "Door gasket replaced", amount: 1100, verified: true },
    ],
  },
  {
    id: "ro",
    name: "Water purifier",
    detail: "RO, 8 litre",
    icon: Droplets,
    warranty: { state: "unknown" },
    entries: [
      { date: "2024-01-10", text: "Bought, no bill", amount: 14500 },
      { date: "2024-07-12", text: "Filters replaced", amount: 1350 },
      { date: "2025-01-15", text: "Filters replaced", amount: 1350 },
      { date: "2025-07-20", text: "Filters and membrane replaced", amount: 2900, verified: true },
    ],
  },
];

/** Laid out like a bank passbook: date, particulars, amount and a running total. */
export function LedgerDemo({ t, exampleLabel }: { t: Messages["home"]["ledger"]; exampleLabel: string }) {
  return (
    <Tabs.Root
      defaultValue={examples[0].id}
      orientation="vertical"
      className="overflow-hidden rounded-xl border bg-card shadow-[0_24px_48px_-24px_rgb(15_23_42/0.25)] md:grid md:grid-cols-[15rem_1fr]"
    >
      <Tabs.List
        aria-label={t.label}
        className="grid grid-cols-3 border-b bg-background md:flex md:flex-col md:gap-1 md:border-b-0 md:border-r md:p-3"
      >
        {examples.map(({ id, name, detail, icon: Icon }) => (
          <Tabs.Trigger
            key={id}
            value={id}
            className="group flex select-none flex-col items-center gap-1.5 border-b-2 border-transparent px-2 py-3 text-center text-sm transition-colors hover:bg-muted data-[state=active]:border-brand data-[state=active]:bg-card md:flex-row md:gap-3 md:rounded-lg md:border md:px-3 md:text-left md:data-[state=active]:border-border"
          >
            <Icon className="size-5 shrink-0 text-slate-500 group-data-[state=active]:text-brand" aria-hidden />
            <span>
              <span className="block font-medium">{name}</span>
              <span className="hidden text-muted-foreground md:block">{detail}</span>
            </span>
          </Tabs.Trigger>
        ))}
        <p className="hidden px-3 pb-1 pt-4 text-xs text-muted-foreground md:mt-auto md:block">{exampleLabel}</p>
      </Tabs.List>

      {examples.map((example) => {
        const total = example.entries.reduce((sum, entry) => sum + entry.amount, 0);
        return (
          <Tabs.Content key={example.id} value={example.id} className="min-w-0 px-4 py-5 sm:px-7 sm:py-6 md:min-h-[23rem]">
            <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
              <div>
                <h2 className="text-lg font-semibold sm:text-xl">{example.name}</h2>
                <p className="text-sm text-muted-foreground">{example.detail}</p>
              </div>
              {example.warranty.state === "active" && (
                <Badge tone="success">{t.warrantyUntil} {formatDate(example.warranty.date)}</Badge>
              )}
              {example.warranty.state === "ended" && (
                <Badge tone="danger">{t.warrantyEnded} {formatDate(example.warranty.date)}</Badge>
              )}
              {example.warranty.state === "unknown" && <Badge>{t.warrantyUnknown}</Badge>}
            </div>

            <table className="mt-5 w-full text-left text-sm tabular-nums sm:text-[0.9375rem]">
              <thead className="text-xs text-muted-foreground sm:text-sm">
                <tr className="border-b border-slate-300">
                  <th className="py-2 pr-3 font-normal">{t.date}</th>
                  <th className="py-2 pr-3 font-normal">{t.particulars}</th>
                  <th className="py-2 text-right font-normal">{t.amount}</th>
                  <th className="hidden py-2 pl-6 text-right font-normal sm:table-cell">{t.total}</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {example.entries.map((entry, index) => (
                  <tr key={entry.date} className="align-top">
                    <td className="whitespace-nowrap py-2.5 pr-3 text-muted-foreground">{formatDate(entry.date)}</td>
                    <td className="py-2.5 pr-3">
                      {entry.text}
                      {entry.verified && (
                        <span className="mt-0.5 flex items-center gap-1 text-xs text-success-foreground sm:text-sm">
                          <BadgeCheck className="size-3.5 shrink-0" aria-hidden />
                          {t.verified}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 text-right">{formatINR(entry.amount)}</td>
                    <td className="hidden py-2.5 pl-6 text-right text-muted-foreground sm:table-cell">
                      {formatINR(example.entries.slice(0, index + 1).reduce((sum, e) => sum + e.amount, 0))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-1 flex items-baseline justify-between gap-4 border-t border-slate-300 pt-3 text-sm sm:text-[0.9375rem]">
              <span>{t.totalSpent}</span>
              <span className="text-lg font-semibold tabular-nums">{formatINR(total)}</span>
            </p>
            <p className="mt-3 text-xs text-muted-foreground md:hidden">{exampleLabel}</p>
          </Tabs.Content>
        );
      })}
    </Tabs.Root>
  );
}
