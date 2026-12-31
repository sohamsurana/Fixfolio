"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { saveServiceRecord } from "@/app/(app)/service-history/actions";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Form } from "@/components/ui/form";
import { ChosenFile, FileButton, FileMessage, FormActions, FormSection, TextField, useFields } from "@/components/ui/form-parts";
import { Textarea } from "@/components/ui/input";
import { Notice } from "@/components/ui/notice";
import { Select } from "@/components/ui/select";
import { fill, type Messages } from "@/i18n";
import type { AssetName } from "@/lib/assets/data";
import { formatFileSize } from "@/lib/assets/files";
import type { FieldProblem } from "@/lib/forms/checks";
import { formatDate } from "@/lib/format";
import { intervalSettledBy } from "@/lib/reminders/interval";
import {
  checkService, serviceFields, serviceTypes, type PartInput, type PartProblems, type ServiceInput, type ServiceProblems,
} from "@/lib/service/validation";
import { AssetSelect } from "./asset-select";
import { CostSection, useCosts } from "./cost-section";
import { useDocumentUpload } from "./use-document-upload";

type OpenReminder = { id: string; asset_id: string; title: string; due_date: string; is_service_interval: boolean; last_done_on: string | null };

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
  const costs = useCosts(fields, initialParts);
  /** Null until the person chooses, and then a normal service restarts its interval by itself. */
  const [chosenId, setReminderId] = useState<string | null>(null);
  const [remindNext, setRemindNext] = useState(true);
  const receipt = useDocumentUpload(householdId);
  const [error, setError] = useState<string | null>(null);
  const [stage, setStage] = useState<"idle" | "uploading" | "saving">("idle");
  const busy = stage !== "idle";

  const choices = reminders.filter((reminder) => reminder.asset_id === values.asset_id);
  const reminderId = chosenId ?? intervalSettledBy(choices, values)?.id ?? "";

  function showProblems(found: ServiceProblems, foundParts: PartProblems) {
    fields.show(found);
    // Fields come first. A part gets the focus only when nothing else is wrong.
    costs.show(foundParts, Object.keys(found).length === 0);
    setError(t.form.fixProblems);
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError(null);
    const filled = costs.takeFilled();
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
    <Form onSubmit={onSubmit} className="max-w-3xl">
      <FormSection title={s.sections.work}>
        <AssetSelect
          assets={assets} value={values.asset_id} onChange={(id) => { change("asset_id", id); setReminderId(null); }}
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

      <CostSection t={t} fields={fields} costs={costs} />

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
    </Form>
  );
}
