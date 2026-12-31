"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { reviewRecord, type ReviewDecision } from "@/app/(app)/technicians/actions";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Form } from "@/components/ui/form";
import { Textarea } from "@/components/ui/input";
import { Notice } from "@/components/ui/notice";
import { Select } from "@/components/ui/select";
import { fill, type Messages } from "@/i18n";
import { formatDate } from "@/lib/format";

type Reminder = { id: string; title: string; due_date: string };

export function ReviewForm({ t, record, reminders, settles = "" }: {
  t: Pick<Messages["app"], "review" | "service" | "common">;
  record: { id: string; version: string; assetId: string; nextServiceDate: string | null };
  /** Open reminders on this asset that the work might settle. */
  reminders: Reminder[];
  /** The one to suggest: the service interval, if this was a normal service. */
  settles?: string;
}) {
  const router = useRouter();
  const [reminderId, setReminderId] = useState(settles);
  const [remindNext, setRemindNext] = useState(true);
  const [declining, setDeclining] = useState(false);
  const [note, setNote] = useState("");
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function decide(decision: ReviewDecision) {
    if (working) return;
    setWorking(true);
    setError(null);
    const result = await reviewRecord(record.id, record.version, decision).catch(() => ({ ok: false as const, changed: false }));
    if (result.ok) {
      toast.success(decision.approve ? t.review.approved : t.review.declined);
      router.replace(decision.approve ? `/assets/${record.assetId}?tab=service` : "/technicians");
      return;
    }
    setWorking(false);
    setError(result.changed ? t.review.changed : t.common.failed);
    if (result.changed) router.refresh();
  }

  if (declining) {
    return (
      <Form className="space-y-4" onSubmit={(event) => { event.preventDefault(); void decide({ approve: false, note }); }}>
        <Field id="note" label={t.review.declineTitle} hint={t.review.declineHint}>
          {(control) => <Textarea {...control} autoFocus maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} className="min-h-24" />}
        </Field>
        {error && <Notice tone="error">{error}</Notice>}
        <div className="flex flex-wrap gap-2.5">
          <Button type="submit" size="lg" variant="destructive" disabled={working}>{working ? t.review.declining : t.review.declineConfirm}</Button>
          <Button type="button" size="lg" variant="outline" disabled={working} onClick={() => { setDeclining(false); setError(null); }}>{t.common.back}</Button>
        </div>
      </Form>
    );
  }

  return (
    <Form className="space-y-5" onSubmit={(event) => { event.preventDefault(); void decide({ approve: true, choice: { reminderId: reminderId || undefined, remindNext: remindNext && Boolean(record.nextServiceDate) } }); }}>
      {reminders.length > 0 && (
        <Field id="reminder" label={t.service.finishes} hint={reminderId ? t.service.finishesHint : undefined}>
          {(control) => (
            <Select {...control} value={reminderId} onChange={(event) => setReminderId(event.target.value)}>
              <option value="">{t.service.finishesNone}</option>
              {reminders.map((reminder) => <option key={reminder.id} value={reminder.id}>{fill(t.service.finishesOption, { title: reminder.title, date: formatDate(reminder.due_date) })}</option>)}
            </Select>
          )}
        </Field>
      )}
      {record.nextServiceDate && (
        <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-[0.9375rem]">
          <input type="checkbox" checked={remindNext} onChange={(event) => setRemindNext(event.target.checked)} className="size-5 shrink-0 accent-brand" />
          {t.service.remindNext} ({formatDate(record.nextServiceDate)})
        </label>
      )}
      <p className="text-sm leading-relaxed text-slate-600">{t.review.meaning}</p>
      {error && <Notice tone="error">{error}</Notice>}
      <div className="flex flex-col gap-2.5 sm:flex-row">
        <Button type="submit" size="lg" disabled={working}>{working ? t.review.approving : t.review.approve}</Button>
        <Button type="button" size="lg" variant="outline" disabled={working} onClick={() => { setDeclining(true); setError(null); }}>{t.review.decline}</Button>
      </div>
    </Form>
  );
}
