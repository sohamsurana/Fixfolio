"use client";

import { Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { saveServiceRecord } from "@/app/(app)/service-history/actions";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { ChosenFile, FileButton, FileMessage, FormActions, FormSection, TextField, useFields } from "@/components/ui/form-parts";
import { Input, Textarea } from "@/components/ui/input";
import { Notice } from "@/components/ui/notice";
import { Select } from "@/components/ui/select";
import { fill, type Messages } from "@/i18n";
import type { AssetName } from "@/lib/assets/data";
import { formatFileSize } from "@/lib/assets/files";
import { parseRupees } from "@/lib/assets/validation";
import type { FieldProblem } from "@/lib/forms/checks";
import { formatDate, formatINR } from "@/lib/format";
import {
  addRupees, checkService, isBlankPart, MAX_PARTS, partsTotal, serviceFields, serviceTypes,
  type PartInput, type PartProblems, type ServiceInput, type ServiceProblems,
} from "@/lib/service/validation";
import { AssetSelect } from "./asset-select";
import { useDocumentUpload } from "./use-document-upload";

type OpenReminder = { id: string; asset_id: string; title: string; due_date: string };
type PartRow = PartInput & { key: number };
const blankPart = (key: number): PartRow => ({ key, name: "", quantity: "1", unit_cost: "" });

export function ServiceForm({ t, assets, householdId, today, initial, initialParts = [], reminders = [], record, backTo }: {
  t: Pick<Messages["app"], "service" | "records" | "problems" | "common" | "serviceTypes" | "form">;
  assets: AssetName[];
  householdId: string;
  today: string;
  initial: ServiceInput;
  initialParts?: PartInput[];
  /** Open reminders that this work might settle. Only used for a new record. */
  reminders?: OpenReminder[];
  /** Set when editing. */
  record?: { id: string; receipts: number };
  /** Where to go after saving. Left out, it goes to the asset the work was done on. */
  backTo?: string;
}) {
  const router = useRouter();
  const s = t.service;
  const fields = useFields<(typeof serviceFields)[number], FieldProblem>(initial, serviceFields);
  const { values, change } = fields;
  const [parts, setParts] = useState<PartRow[]>(() => initialParts.map((part, key) => ({ ...part, key })));
  const [partProblems, setPartProblems] = useState<PartProblems>({});
  // The parts' cost follows the list until someone types their own figure.
  const [ownPartsCost, setOwnPartsCost] = useState(Boolean(initial.parts_cost));
  const [reminderId, setReminderId] = useState("");
  const [remindNext, setRemindNext] = useState(true);
  const receipt = useDocumentUpload(householdId);
  const [error, setError] = useState<string | null>(null);
  const [stage, setStage] = useState<"idle" | "uploading" | "saving">("idle");
  const busy = stage !== "idle";

  const choices = reminders.filter((reminder) => reminder.asset_id === values.asset_id);
  const amount = (text: string) => parseRupees(text) ?? 0;
  const total = addRupees(amount(values.labour_charges), amount(values.parts_cost), amount(values.other_charges));

  function changeParts(next: PartRow[]) {
    setParts(next);
    setPartProblems({});
    if (!ownPartsCost) change("parts_cost", partsTotal(next)?.toString() ?? "");
  }
  const changePart = (key: number, field: keyof PartInput, value: string) =>
    changeParts(parts.map((part) => (part.key === key ? { ...part, [field]: value } : part)));

  function showProblems(found: ServiceProblems, foundParts: PartProblems) {
    fields.show(found);
    setPartProblems(foundParts);
    setError(t.form.fixProblems);
    const [firstPart] = Object.entries(foundParts);
    if (Object.keys(found).length === 0 && firstPart) document.getElementById(`part-${firstPart[0]}-${Object.keys(firstPart[1])[0]}`)?.focus();
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError(null);
    // Rows left empty go away, so that places in the list match what the server sees.
    const filled = parts.filter((part) => !isBlankPart(part));
    setParts(filled);
    const checked = checkService(values, filled, today);
    if (!checked.ok) return showProblems(checked.problems, checked.partProblems);

    try {
      let uploaded: Awaited<ReturnType<typeof receipt.upload>> = null;
      if (receipt.file) {
        setStage("uploading");
        uploaded = await receipt.upload();
        if (!uploaded) {
          setError(fill(t.form.fileProblems.upload, { file: receipt.file.name }));
          return setStage("idle");
        }
      }
      setStage("saving");
      const result = await saveServiceRecord(record?.id ?? null, values, filled, {
        receipt: uploaded ?? undefined,
        reminderId: choices.some((reminder) => reminder.id === reminderId) ? reminderId : undefined,
        remindNext: remindNext && Boolean(values.next_service_date),
      });
      if (result.ok) {
        toast.success(s.saved);
        router.push(backTo ?? `/assets/${result.assetId}?tab=service`);
        return;
      }
      if (result.problems) showProblems(result.problems, result.partProblems ?? {});
      else setError(t.common.failed);
    } catch {
      setError(t.common.failed);
    }
    setStage("idle");
  }

  const text = { fields, messages: t.problems };
  return (
    <form onSubmit={onSubmit} noValidate className="max-w-3xl">
      <FormSection title={s.sections.work}>
        <AssetSelect
          assets={assets} value={values.asset_id} onChange={(id) => { change("asset_id", id); setReminderId(""); }}
          label={t.records.asset} none={t.records.chooseAsset} disabled={Boolean(record)} className="sm:col-span-2"
          error={fields.problems.asset_id && t.problems[fields.problems.asset_id]}
        />
        <TextField {...text} name="service_date" label={s.date} type="date" max={today} />
        <Field id="service_type" label={s.type} error={fields.problems.service_type && t.problems[fields.problems.service_type]}>
          {(control) => (
            <Select {...control} name="service_type" value={values.service_type} onChange={(event) => change("service_type", event.target.value)}>
              {serviceTypes.map((type) => <option key={type} value={type}>{t.serviceTypes[type]}</option>)}
            </Select>
          )}
        </Field>
        <Field id="description" label={s.description} hint={s.descriptionHint} error={fields.problems.description && t.problems[fields.problems.description]} className="sm:col-span-2">
          {(control) => <Textarea {...control} name="description" value={values.description} onChange={(event) => change("description", event.target.value)} className="min-h-24" />}
        </Field>
      </FormSection>

      <FormSection title={s.sections.who}>
        <TextField {...text} name="provider_name" label={s.provider} />
        <TextField {...text} name="provider_phone" label={s.phone} type="tel" inputMode="tel" />
      </FormSection>

      <FormSection title={s.sections.cost}>
        <fieldset className="sm:col-span-2">
          <legend className="text-sm font-medium">{s.parts}</legend>
          {parts.length === 0 && <p className="mt-1 text-sm text-muted-foreground">{s.partsHint}</p>}
          <ul className="mt-2 space-y-4 sm:space-y-2.5">
            {parts.map((part, index) => {
              const problems = partProblems[index] ?? {};
              const input = (field: keyof PartInput, label: string, props: React.ComponentProps<"input">) => {
                const id = `part-${index}-${field}`;
                const problem = problems[field];
                return (
                  <div className={props.className}>
                    <label htmlFor={id} className={`mb-1 block text-sm text-muted-foreground ${index > 0 ? "sm:sr-only" : ""}`}>{label}</label>
                    <Input
                      {...props} id={id} autoComplete="off" value={part[field]} className=""
                      aria-invalid={problem ? true : undefined} aria-describedby={problem ? `${id}-message` : undefined}
                      onChange={(event) => changePart(part.key, field, event.target.value)}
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
                    onClick={() => changeParts(parts.filter((other) => other.key !== part.key))}
                    className={index > 0 ? "mt-6 sm:mt-0" : "mt-6"}
                  >
                    <X aria-hidden />
                  </Button>
                </li>
              );
            })}
          </ul>
          {parts.length < MAX_PARTS && (
            <Button type="button" variant="outline" size="sm" className="mt-3" onClick={() => setParts([...parts, blankPart(Math.max(0, ...parts.map((part) => part.key + 1)))])}>
              <Plus aria-hidden />{s.addPart}
            </Button>
          )}
        </fieldset>
        <div className="grid gap-5 sm:col-span-2 sm:grid-cols-3">
          <TextField {...text} name="labour_charges" label={s.labour} inputMode="decimal" />
          <TextField
            name="parts_cost" label={s.partsCost} inputMode="decimal" messages={t.problems}
            hint={!ownPartsCost && values.parts_cost ? s.partsCostHint : undefined}
            fields={{ ...fields, change: (name, value) => { setOwnPartsCost(value !== ""); change(name, value); } }}
          />
          <TextField {...text} name="other_charges" label={s.other} hint={s.otherHint} inputMode="decimal" />
        </div>
        <p className="flex items-baseline justify-between gap-4 border-t border-slate-300 pt-3 sm:col-span-2">
          <span>{s.totalLabel}</span>
          <output className="text-lg font-semibold tabular-nums">{formatINR(total)}</output>
        </p>
      </FormSection>

      <FormSection title={s.sections.next}>
        <TextField {...text} name="next_service_date" label={s.nextDate} hint={s.nextDateHint} type="date" min={values.service_date || undefined} />
        {!record && choices.length > 0 && (
          <Field id="reminder" label={s.finishes} hint={reminderId ? s.finishesHint : undefined}>
            {(control) => (
              <Select {...control} value={reminderId} onChange={(event) => setReminderId(event.target.value)}>
                <option value="">{s.finishesNone}</option>
                {choices.map((reminder) => (
                  <option key={reminder.id} value={reminder.id}>{fill(s.finishesOption, { title: reminder.title, date: formatDate(reminder.due_date) })}</option>
                ))}
              </Select>
            )}
          </Field>
        )}
        {!record && values.next_service_date && (
          <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-[0.9375rem] sm:col-span-2">
            <input type="checkbox" checked={remindNext} onChange={(event) => setRemindNext(event.target.checked)} className="size-5 accent-brand" />
            {s.remindNext}
          </label>
        )}
      </FormSection>

      <FormSection title={s.sections.files}>
        <div className="sm:col-span-2">
          {receipt.file ? (
            <ChosenFile name={receipt.file.name} size={formatFileSize(receipt.file.size)} removeLabel={`${t.form.remove} ${receipt.file.name}`} disabled={busy} onRemove={receipt.clear} />
          ) : (
            <FileButton id="receipt" accept="application/pdf,image/jpeg,image/png" onFile={receipt.choose} disabled={busy} describedBy="receipt-message" label={record?.receipts ? t.form.addBill : t.form.chooseBill} />
          )}
          <FileMessage
            id="receipt-message"
            hint={record?.receipts ? fill(s.receiptSaved, { count: record.receipts }) : s.receiptHint}
            problem={receipt.problem && receipt.problem !== "missing" ? t.form.fileProblems[receipt.problem] : undefined}
          />
        </div>
      </FormSection>

      <FormSection title={s.sections.notes}>
        <Field id="notes" label={s.sections.notes} error={fields.problems.notes && t.problems[fields.problems.notes]} className="sm:col-span-2 [&>div:first-child]:sr-only">
          {(control) => <Textarea {...control} name="notes" value={values.notes} onChange={(event) => change("notes", event.target.value)} />}
        </Field>
      </FormSection>

      {error && <Notice tone="error" className="mb-4">{error}</Notice>}
      <FormActions>
        <Button type="submit" size="lg" disabled={busy} className="flex-1 sm:flex-none">
          {stage === "uploading" ? t.form.uploading : stage === "saving" ? t.common.saving : s.submit}
        </Button>
        <Button type="button" size="lg" variant="outline" disabled={busy} onClick={() => router.push(backTo ?? "/service-history")}>{t.common.cancel}</Button>
      </FormActions>
    </form>
  );
}
