"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { saveWarranty } from "@/app/(app)/assets/warranty-actions";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Form } from "@/components/ui/form";
import { FormActions, TextField, useFields } from "@/components/ui/form-parts";
import { Textarea } from "@/components/ui/input";
import { Notice } from "@/components/ui/notice";
import { Select } from "@/components/ui/select";
import type { Messages } from "@/i18n";
import type { FieldProblem } from "@/lib/forms/checks";
import { checkWarranty, warrantyFields, warrantyTypes, type WarrantyInput } from "@/lib/warranties/validation";
import { AlertPicker } from "./alert-picker";

export function WarrantyForm({ t, assetId, initial, initialAlerts, id = null }: {
  t: Pick<Messages["app"], "warrantyForm" | "reminders" | "problems" | "common">;
  assetId: string;
  initial: WarrantyInput;
  initialAlerts: number[];
  /** Set when editing. */
  id?: string | null;
}) {
  const router = useRouter();
  const w = t.warrantyForm;
  const backTo = `/assets/${assetId}?tab=warranty`;
  const fields = useFields<(typeof warrantyFields)[number], FieldProblem>(initial, warrantyFields);
  const { values, change, problems } = fields;
  const [alerts, setAlerts] = useState(initialAlerts);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (saving) return;
    setFailed(false);
    const checked = checkWarranty(values);
    if (!checked.ok) return fields.show(checked.problems);
    setSaving(true);
    const result = await saveWarranty(assetId, id, values, alerts).catch(() => ({ ok: false as const, problems: undefined }));
    if (result.ok) {
      toast.success(w.saved);
      router.push(backTo);
      return;
    }
    setSaving(false);
    if (result.problems) fields.show(result.problems);
    else setFailed(true);
  }

  const text = { fields, messages: t.problems };
  return (
    <Form onSubmit={onSubmit} className="max-w-3xl">
      <div className="grid gap-5 pb-6 sm:grid-cols-2">
        <Field id="warranty_type" label={w.type} error={problems.warranty_type && t.problems[problems.warranty_type]}>
          {(control) => (
            <Select {...control} name="warranty_type" value={values.warranty_type} onChange={(event) => change("warranty_type", event.target.value)}>
              {warrantyTypes.map((type) => <option key={type} value={type}>{w.types[type]}</option>)}
            </Select>
          )}
        </Field>
        <TextField {...text} name="provider" label={w.provider} hint={w.providerHint} />
        <TextField {...text} name="start_date" label={w.starts} type="date" />
        <TextField {...text} name="end_date" label={w.ends} type="date" />
        <Field id="coverage_notes" label={w.coverage} hint={w.coverageHint} error={problems.coverage_notes && t.problems[problems.coverage_notes]} className="sm:col-span-2">
          {(control) => <Textarea {...control} name="coverage_notes" value={values.coverage_notes} onChange={(event) => change("coverage_notes", event.target.value)} className="min-h-24" />}
        </Field>
        {values.end_date && <AlertPicker legend={w.alerts} value={alerts} onChange={setAlerts} t={t.reminders} />}
      </div>
      {failed && <Notice tone="error" className="mb-4">{t.common.failed}</Notice>}
      <FormActions>
        <Button type="submit" size="lg" disabled={saving} className="flex-1 sm:flex-none">{saving ? t.common.saving : w.submit}</Button>
        <Button type="button" size="lg" variant="outline" disabled={saving} onClick={() => router.push(backTo)}>{t.common.cancel}</Button>
      </FormActions>
    </Form>
  );
}
