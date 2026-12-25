"use client";

import { EyeOff } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { createPassport, loadPreview } from "@/app/(app)/assets/[id]/passport/actions";
import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";
import { Notice } from "@/components/ui/notice";
import { ShareLink } from "@/components/ui/share-link";
import { fill, type Messages } from "@/i18n";
import { addDays } from "@/lib/dates";
import { formatDate } from "@/lib/format";
import type { PassportPreview } from "@/lib/passports/data";
import { passportDayChoices, passportExtras, type PassportDays, type PassportExtra, type PassportOptions } from "@/lib/passports/report";
import { PassportReportView, type PassportText } from "./passport-report";

export function PassportForm({ t, report, common, asset, initial, today }: {
  t: Messages["app"]["passportForm"];
  report: PassportText;
  common: Pick<Messages["app"]["common"], "cancel" | "failed">;
  asset: { id: string; name: string };
  /** The preview with nothing extra shared. */
  initial: PassportPreview;
  today: string;
}) {
  const [options, setOptions] = useState<PassportOptions>({ serial: false, price: false, costs: false, documents: false });
  const [days, setDays] = useState<PassportDays>(30);
  const [preview, setPreview] = useState(initial);
  const [status, setStatus] = useState<"ready" | "updating" | "failed">("ready");
  const [consent, setConsent] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [needsConsent, setNeedsConsent] = useState(false);
  const [working, setWorking] = useState(false);
  const [link, setLink] = useState<string | null>(null);
  const latest = useRef(0);

  /** The database draws every preview, so what is shown here can't differ from what is shared. */
  async function refresh(next: PassportOptions) {
    const request = ++latest.current;
    // Agreeing to one version is not agreeing to the next.
    setConsent(false);
    setStatus("updating");
    const loaded = await loadPreview(asset.id, next).catch(() => null);
    if (request !== latest.current) return;
    if (loaded) setPreview(loaded);
    setStatus(loaded ? "ready" : "failed");
  }

  function toggle(extra: PassportExtra, on: boolean) {
    const next = { ...options, [extra]: on };
    setOptions(next);
    setProblem(null);
    void refresh(next);
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (working || status !== "ready") return;
    setProblem(null);
    if (!consent) {
      setNeedsConsent(true);
      document.getElementById("consent")?.focus();
      return;
    }
    setWorking(true);
    const result = await createPassport(asset.id, options, days, preview.fingerprint, true).catch(() => ({ ok: false as const, reason: undefined }));
    setWorking(false);
    if (result.ok) return setLink(window.location.origin + result.path);
    setProblem(result.reason === "changed" ? t.changed : result.reason === "limited" ? t.limited : common.failed);
    if (result.reason === "changed") void refresh(options);
  }

  const back = `/assets/${asset.id}?tab=resale`;
  if (link) {
    return (
      <ShareLink
        title={t.readyTitle} body={fill(t.readyBody, { date: formatDate(addDays(today, days)), asset: asset.name })}
        link={link} message={fill(t.message, { asset: preview.report.name, link })} labels={t}
      >
        <Button asChild variant="ghost"><a href={link} target="_blank" rel="noreferrer">{t.open}</a></Button>
        <Button asChild variant="ghost"><Link href={back}>{t.done}</Link></Button>
      </ShareLink>
    );
  }

  return (
    <Form onSubmit={onSubmit} className="grid gap-x-12 gap-y-9 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-start">
      <div className="space-y-8">
        <fieldset>
          <legend className="mb-1 text-lg font-semibold">{t.extrasTitle}</legend>
          <div className="divide-y border-y">
            {passportExtras.map((extra) => (
              <label key={extra} className="flex cursor-pointer gap-3 py-3.5">
                <input
                  type="checkbox" checked={options[extra]} onChange={(event) => toggle(extra, event.target.checked)}
                  aria-labelledby={`${extra}-label`} aria-describedby={`${extra}-hint`} className="mt-0.5 size-5 shrink-0 accent-brand"
                />
                <span>
                  <span id={`${extra}-label`} className="block font-medium">{t.extras[extra].label}</span>
                  <span id={`${extra}-hint`} className="block text-sm leading-relaxed text-muted-foreground">{t.extras[extra].hint}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <p className="flex gap-3 text-[0.9375rem] leading-relaxed">
          <EyeOff className="mt-1 size-4 shrink-0 text-slate-500" aria-hidden />
          <span><span className="block font-medium">{t.neverTitle}</span><span className="text-slate-600">{t.never}</span></span>
        </p>
        <fieldset aria-describedby="days-hint">
          <legend className="mb-2 text-lg font-semibold">{t.days}</legend>
          <div className="grid grid-cols-3 gap-2">
            {passportDayChoices.map((choice) => (
              <label
                key={choice}
                className="flex h-11 cursor-pointer select-none items-center justify-center rounded-lg border border-input bg-card text-sm transition-[border-color,background-color,transform] duration-150 ease-out hover:border-slate-400 active:scale-[0.97] has-checked:border-brand has-checked:bg-accent has-checked:font-medium has-checked:text-primary has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring"
              >
                <input type="radio" name="days" value={choice} checked={days === choice} onChange={() => setDays(choice)} className="sr-only" />
                {t.dayChoices[choice]}
              </label>
            ))}
          </div>
          <p id="days-hint" className="mt-1.5 text-sm text-muted-foreground">{t.daysHint}</p>
        </fieldset>
      </div>

      <section aria-busy={status === "updating"}>
        <h2 className="text-lg font-semibold">{t.previewTitle}</h2>
        <p className="mt-1 text-sm leading-relaxed text-slate-600">{t.previewHint}</p>
        <p role="status" className="sr-only">{status === "updating" ? t.updating : ""}</p>
        {status === "failed" ? (
          <Notice tone="error" className="mt-4">
            {t.previewFailed} <button type="button" className="font-medium underline underline-offset-2" onClick={() => refresh(options)}>{t.retry}</button>
          </Notice>
        ) : (
          <div className={`mt-4 rounded-xl border bg-card p-4 transition-opacity duration-150 ease-out sm:p-6 ${status === "updating" ? "opacity-60" : ""}`}>
            <PassportReportView report={preview.report} t={report} today={today} preview />
          </div>
        )}
        <div className="mt-6 space-y-4">
          <div>
            <label className="flex cursor-pointer gap-3">
              <input
                id="consent" type="checkbox" checked={consent} disabled={status !== "ready"} aria-invalid={needsConsent || undefined} aria-describedby={needsConsent ? "consent-problem" : undefined}
                onChange={(event) => { setConsent(event.target.checked); setNeedsConsent(false); }} className="mt-0.5 size-5 shrink-0 accent-brand"
              />
              <span className="leading-relaxed">{t.consent}</span>
            </label>
            {needsConsent && <p id="consent-problem" role="alert" className="mt-1 pl-8 text-sm text-destructive-foreground">{t.consentNeeded}</p>}
          </div>
          {problem && <Notice tone="error">{problem}</Notice>}
          <div className="flex gap-2.5">
            <Button type="submit" size="lg" disabled={working || status !== "ready"} className="flex-1 sm:flex-none">{working ? t.working : t.submit}</Button>
            <Button asChild size="lg" variant="outline"><Link href={back}>{common.cancel}</Link></Button>
          </div>
        </div>
      </section>
    </Form>
  );
}
