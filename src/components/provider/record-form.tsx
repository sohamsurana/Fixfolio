"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { sendRecord } from "@/app/provider/actions";
import { CostSection, useCosts } from "@/components/records/cost-section";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Form } from "@/components/ui/form";
import { FormActions, FormSection, TextField, useFields } from "@/components/ui/form-parts";
import { Textarea } from "@/components/ui/input";
import { Notice } from "@/components/ui/notice";
import { Select } from "@/components/ui/select";
import type { Messages } from "@/i18n";
import type { FieldProblem } from "@/lib/forms/checks";
import {
  checkService, serviceFields, serviceTypes, type PartInput, type PartProblems, type ServiceField, type ServiceInput, type ServiceProblems,
} from "@/lib/service/validation";

/** The technician's version of the service form. Who did the work comes from their profile, so it isn't asked. */
export function RecordForm({ t, today, recordId, initial, initialParts }: {
  t: Pick<Messages["app"], "provider" | "service" | "serviceTypes" | "problems" | "common" | "form">;
  today: string;
  /** Null for a new record. */
  recordId: string | null;
  initial: ServiceInput;
  initialParts: PartInput[];
}) {
  const router = useRouter();
  const s = t.service;
  const fields = useFields<ServiceField, FieldProblem>(initial, serviceFields);
  const { values, change, problems } = fields;
  const costs = useCosts(fields, initialParts);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const back = `/provider/assets/${initial.asset_id}`;

  function showProblems(found: ServiceProblems, foundParts: PartProblems) {
    fields.show(found);
    costs.show(foundParts, Object.keys(found).length === 0);
    setError(t.form.fixProblems);
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (sending) return;
    setError(null);
    const filled = costs.takeFilled();
    const checked = checkService(values, filled, today);
    if (!checked.ok) return showProblems(checked.problems, checked.partProblems);
    setSending(true);
    const result = await sendRecord(recordId, values, filled).catch(() => ({ ok: false as const, problems: undefined, partProblems: undefined, reason: undefined }));
    if (result.ok) {
      toast.success(t.provider.sent);
      router.push(back);
      return;
    }
    setSending(false);
    if (result.problems) showProblems(result.problems, result.partProblems ?? {});
    else setError(result.reason === "no_access" ? t.provider.noAccess : result.reason === "limited" ? t.provider.limited : t.common.failed);
  }

  const text = { fields, messages: t.problems };
  return (
    <Form onSubmit={onSubmit} className="max-w-3xl">
      <FormSection title={s.sections.work}>
        <TextField {...text} name="service_date" label={s.date} type="date" max={today} />
        <Field id="service_type" label={s.type} error={problems.service_type && t.problems[problems.service_type]}>
          {(control) => (
            <Select {...control} name="service_type" value={values.service_type} onChange={(event) => change("service_type", event.target.value)}>
              {serviceTypes.map((type) => <option key={type} value={type}>{t.serviceTypes[type]}</option>)}
            </Select>
          )}
        </Field>
        <Field id="description" label={s.description} hint={s.descriptionHint} error={problems.description && t.problems[problems.description]} className="sm:col-span-2">
          {(control) => <Textarea {...control} name="description" value={values.description} onChange={(event) => change("description", event.target.value)} className="min-h-24" />}
        </Field>
      </FormSection>
      <CostSection t={t} fields={fields} costs={costs} />
      <FormSection title={s.sections.next}>
        <TextField {...text} name="next_service_date" label={s.nextDate} type="date" min={values.service_date || undefined} />
        <Field id="notes" label={s.notesLabel} hint={t.provider.notesHint} error={problems.notes && t.problems[problems.notes]} className="sm:col-span-2">
          {(control) => <Textarea {...control} name="notes" value={values.notes} onChange={(event) => change("notes", event.target.value)} />}
        </Field>
      </FormSection>
      {error && <Notice tone="error" className="mb-4">{error}</Notice>}
      <FormActions>
        <Button type="submit" size="lg" disabled={sending} className="flex-1 sm:flex-none">{sending ? t.provider.sending : t.provider.send}</Button>
        <Button type="button" size="lg" variant="outline" disabled={sending} onClick={() => router.push(back)}>{t.common.cancel}</Button>
      </FormActions>
    </Form>
  );
}
