"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { saveReminder } from "@/app/(app)/reminders/actions";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Form } from "@/components/ui/form";
import { FormActions, TextField, useFields } from "@/components/ui/form-parts";
import { Input } from "@/components/ui/input";
import { Notice } from "@/components/ui/notice";
import { Select } from "@/components/ui/select";
import type { Messages } from "@/i18n";
import type { AssetName } from "@/lib/assets/data";
import type { FieldProblem } from "@/lib/forms/checks";
import { repeatUnits } from "@/lib/reminders/schedule";
import { checkReminder, reminderFields, type ReminderInput } from "@/lib/reminders/validation";
import { AlertPicker } from "./alert-picker";
import { AssetSelect } from "./asset-select";

export function ReminderForm({ t, assets, initial, initialAlerts, id = null, backTo }: {
  t: Pick<Messages["app"], "reminders" | "records" | "problems" | "common">;
  assets: AssetName[];
  initial: ReminderInput;
  initialAlerts: number[];
  /** Set when editing. */
  id?: string | null;
  backTo: string;
}) {
  const router = useRouter();
  const r = t.reminders;
  const fields = useFields<(typeof reminderFields)[number], FieldProblem>(initial, reminderFields);
  const { values, change, problems } = fields;
  const [alerts, setAlerts] = useState(initialAlerts);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (saving) return;
    setFailed(false);
    const checked = checkReminder(values);
    if (!checked.ok) return fields.show(checked.problems);
    setSaving(true);
    const result = await saveReminder(id, values, alerts).catch(() => ({ ok: false as const, problems: undefined }));
    if (result.ok) {
      toast.success(r.saved);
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
        <AssetSelect
          assets={assets} value={values.asset_id} onChange={(value) => change("asset_id", value)} label={t.records.asset}
          none={t.records.chooseAsset} disabled={id !== null} className="sm:col-span-2" error={problems.asset_id && t.problems[problems.asset_id]}
        />
        <TextField {...text} name="title" label={r.name} hint={r.nameHint} maxLength={160} className="sm:col-span-2" />
        <TextField {...text} name="due_date" label={r.dueDate} type="date" />
        <TextField {...text} name="estimated_cost" label={r.cost} hint={r.costHint} inputMode="decimal" />
        <Field id="repeat_unit" label={r.repeat} hint={values.repeat_unit ? r.repeatHint : undefined} error={problems.repeat_unit && t.problems[problems.repeat_unit]}>
          {(control) => (
            <Select {...control} name="repeat_unit" value={values.repeat_unit} onChange={(event) => change("repeat_unit", event.target.value)}>
              <option value="">{r.repeatNone}</option>
              {repeatUnits.map((unit) => <option key={unit} value={unit}>{r.repeatUnits[unit]}</option>)}
            </Select>
          )}
        </Field>
        {values.repeat_unit && (
          <Field id="repeat_every" label={`${r.repeatEvery} ${r.repeatUnits[values.repeat_unit as keyof typeof r.repeatUnits]?.toLowerCase()}`} error={problems.repeat_every && t.problems[problems.repeat_every]}>
            {(control) => <Input {...control} name="repeat_every" inputMode="numeric" autoComplete="off" maxLength={3} value={values.repeat_every} onChange={(event) => change("repeat_every", event.target.value)} />}
          </Field>
        )}
        <AlertPicker legend={r.alerts} value={alerts} onChange={setAlerts} t={r} />
      </div>
      {failed && <Notice tone="error" className="mb-4">{t.common.failed}</Notice>}
      <FormActions>
        <Button type="submit" size="lg" disabled={saving} className="flex-1 sm:flex-none">{saving ? t.common.saving : r.submit}</Button>
        <Button type="button" size="lg" variant="outline" disabled={saving} onClick={() => router.push(backTo)}>{t.common.cancel}</Button>
      </FormActions>
    </Form>
  );
}
