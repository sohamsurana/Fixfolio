"use client";

import { Plus, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FormSection, TextField } from "@/components/ui/form-parts";
import { Input } from "@/components/ui/input";
import { fill, type Messages } from "@/i18n";
import { parseRupees } from "@/lib/assets/validation";
import { formatINR } from "@/lib/format";
import { addRupees, isBlankPart, MAX_PARTS, partsTotal, type PartInput, type PartProblems } from "@/lib/service/validation";

type CostField = "labour_charges" | "parts_cost" | "other_charges";
type CostFields = {
  values: Record<CostField, string>;
  problems: Partial<Record<CostField, string>>;
  change: (name: CostField, value: string) => void;
};
type PartRow = PartInput & { key: number };

/** The parts list and what it adds up to. Shared by the household's form and the technician's. */
export function useCosts(fields: CostFields, initialParts: PartInput[]) {
  const [parts, setParts] = useState<PartRow[]>(() => initialParts.map((part, key) => ({ ...part, key })));
  const [problems, setProblems] = useState<PartProblems>({});
  // The parts' cost follows the list until someone types their own figure.
  const [ownPartsCost, setOwnPartsCost] = useState(Boolean(fields.values.parts_cost));
  const amount = (text: string) => parseRupees(text) ?? 0;

  function changeParts(next: PartRow[]) {
    setParts(next);
    setProblems({});
    if (!ownPartsCost) fields.change("parts_cost", partsTotal(next)?.toString() ?? "");
  }

  return {
    parts,
    problems,
    isFilledIn: !ownPartsCost,
    total: addRupees(amount(fields.values.labour_charges), amount(fields.values.parts_cost), amount(fields.values.other_charges)),
    add: () => setParts([...parts, { key: Math.max(0, ...parts.map((part) => part.key + 1)), name: "", quantity: "1", unit_cost: "" }]),
    remove: (key: number) => changeParts(parts.filter((part) => part.key !== key)),
    changePart: (key: number, field: keyof PartInput, value: string) =>
      changeParts(parts.map((part) => (part.key === key ? { ...part, [field]: value } : part))),
    changePartsCost(name: CostField, value: string) {
      setOwnPartsCost(value !== "");
      fields.change(name, value);
    },
    /** Rows left empty go away, so that places in the list match what the server sees. */
    takeFilled() {
      const filled = parts.filter((part) => !isBlankPart(part));
      setParts(filled);
      return filled;
    },
    show(found: PartProblems, focus: boolean) {
      setProblems(found);
      const [first] = Object.entries(found);
      if (focus && first) document.getElementById(`part-${first[0]}-${Object.keys(first[1])[0]}`)?.focus();
    },
  };
}

export function CostSection({ t, fields, costs }: {
  t: Pick<Messages["app"], "service" | "problems">;
  fields: CostFields;
  costs: ReturnType<typeof useCosts>;
}) {
  const s = t.service;
  const text = { fields, messages: t.problems };
  return (
    <FormSection title={s.sections.cost}>
      <fieldset className="sm:col-span-2">
        <legend className="text-sm font-medium">{s.parts}</legend>
        {costs.parts.length === 0 && <p className="mt-1 text-sm text-muted-foreground">{s.partsHint}</p>}
        <ul className="mt-2 space-y-4 sm:space-y-2.5">
          {costs.parts.map((part, index) => {
            const problems = costs.problems[index] ?? {};
            const input = (field: keyof PartInput, label: string, props: React.ComponentProps<"input">) => {
              const id = `part-${index}-${field}`;
              const problem = problems[field];
              return (
                <div className={props.className}>
                  <label htmlFor={id} className={`mb-1 block text-sm text-muted-foreground ${index > 0 ? "sm:sr-only" : ""}`}>{label}</label>
                  <Input
                    {...props} id={id} autoComplete="off" value={part[field]} className=""
                    aria-invalid={problem ? true : undefined} aria-describedby={problem ? `${id}-message` : undefined}
                    onChange={(event) => costs.changePart(part.key, field, event.target.value)}
                  />
                  {problem && <p id={`${id}-message`} className="mt-1 text-sm text-destructive-foreground">{t.problems[problem]}</p>}
                </div>
              );
            };
            return (
              <li key={part.key} className="grid grid-cols-[5.5rem_minmax(0,1fr)_2.75rem] items-start gap-x-2.5 gap-y-2 sm:grid-cols-[minmax(0,1fr)_5.5rem_8rem_2.75rem]">
                {input("name", s.partName, { className: "col-span-3 sm:col-span-1", maxLength: 200 })}
                {input("quantity", s.quantity, { inputMode: "numeric" })}
                {input("unit_cost", s.unitCost, { inputMode: "decimal" })}
                <Button
                  type="button" variant="ghost" size="icon" aria-label={fill(s.removePart, { number: index + 1 })}
                  onClick={() => costs.remove(part.key)}
                  className={index > 0 ? "mt-6 sm:mt-0" : "mt-6"}
                >
                  <X aria-hidden />
                </Button>
              </li>
            );
          })}
        </ul>
        {costs.parts.length < MAX_PARTS && (
          <Button type="button" variant="outline" size="sm" className="mt-3" onClick={costs.add}>
            <Plus aria-hidden />{s.addPart}
          </Button>
        )}
      </fieldset>
      <div className="grid gap-5 sm:col-span-2 sm:grid-cols-3">
        <TextField {...text} name="labour_charges" label={s.labour} inputMode="decimal" />
        <TextField
          name="parts_cost" label={s.partsCost} inputMode="decimal" messages={t.problems}
          hint={costs.isFilledIn && fields.values.parts_cost ? s.partsCostHint : undefined}
          fields={{ ...fields, change: costs.changePartsCost }}
        />
        <TextField {...text} name="other_charges" label={s.other} hint={s.otherHint} inputMode="decimal" />
      </div>
      <p className="flex items-baseline justify-between gap-4 border-t border-slate-300 pt-3 sm:col-span-2">
        <span>{s.totalLabel}</span>
        <output className="text-lg font-semibold tabular-nums">{formatINR(costs.total)}</output>
      </p>
    </FormSection>
  );
}
