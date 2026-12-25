"use client";

import { Copy, Eye, EyeOff, MessageCircle } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { inviteTechnician } from "@/app/(app)/technicians/actions";
import { AssetSelect } from "@/components/records/asset-select";
import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";
import { TextField, useFields } from "@/components/ui/form-parts";
import { Input } from "@/components/ui/input";
import { Notice } from "@/components/ui/notice";
import { fill, type Messages } from "@/i18n";
import type { AssetName } from "@/lib/assets/data";
import type { FieldProblem } from "@/lib/forms/checks";
import { accessDayChoices, checkInvite, inviteFields, type InviteField } from "@/lib/technicians/validation";

type T = Pick<Messages["app"], "inviteForm" | "records" | "problems" | "common">;

export function InviteForm({ t, assets, assetId }: { t: T; assets: AssetName[]; assetId: string }) {
  const f = t.inviteForm;
  const fields = useFields<InviteField, FieldProblem>({ asset_id: assetId, name: "", days: "30", history: "" }, inviteFields);
  const { values, problems, change } = fields;
  const [error, setError] = useState<string | null>(null);
  const [working, setWorking] = useState(false);
  const [link, setLink] = useState<string | null>(null);
  const asset = assets.find(({ id }) => id === values.asset_id)?.name ?? "";

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (working) return;
    setError(null);
    const checked = checkInvite(values);
    if (!checked.ok) return fields.show(checked.problems);
    setWorking(true);
    const result = await inviteTechnician(values).catch(() => ({ ok: false as const, problems: undefined, limited: false }));
    setWorking(false);
    if (result.ok) setLink(window.location.origin + result.path);
    else if (result.problems) fields.show(result.problems);
    else setError(result.limited ? f.limited : t.common.failed);
  }

  if (link) return <InviteLink t={f} link={link} name={values.name.trim()} asset={asset} />;

  return (
    <Form onSubmit={onSubmit} className="max-w-xl space-y-6">
      <AssetSelect
        assets={assets} value={values.asset_id} onChange={(id) => change("asset_id", id)}
        label={t.records.asset} none={t.records.chooseAsset} error={problems.asset_id && t.problems[problems.asset_id]}
      />
      <TextField fields={fields} messages={t.problems} name="name" label={f.name} hint={f.nameHint} maxLength={120} />
      <fieldset aria-describedby="days-hint">
        <legend className="mb-2 text-sm font-medium">{f.days}</legend>
        <div className="grid grid-cols-4 gap-2">
          {accessDayChoices.map((days) => (
            <label
              key={days}
              className="flex h-11 cursor-pointer select-none items-center justify-center rounded-lg border border-input bg-card text-sm transition-[border-color,background-color,transform] duration-150 ease-out hover:border-slate-400 active:scale-[0.97] has-checked:border-brand has-checked:bg-accent has-checked:font-medium has-checked:text-primary has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring"
            >
              <input type="radio" name="days" value={days} checked={values.days === String(days)} onChange={() => change("days", String(days))} className="sr-only" />
              {f.dayChoices[days]}
            </label>
          ))}
        </div>
        <p id="days-hint" className="mt-1.5 text-sm text-muted-foreground">{f.daysHint}</p>
      </fieldset>
      <div className="flex gap-3">
        <input
          id="history" type="checkbox" checked={values.history === "yes"} onChange={(event) => change("history", event.target.checked ? "yes" : "")}
          aria-describedby="history-hint" className="mt-0.5 size-5 shrink-0 accent-brand"
        />
        <div>
          <label htmlFor="history" className="font-medium">{f.history}</label>
          <p id="history-hint" className="text-sm leading-relaxed text-muted-foreground">{f.historyHint}</p>
        </div>
      </div>

      <dl className="divide-y rounded-xl border bg-card px-4 text-[0.9375rem] leading-relaxed sm:px-5" aria-live="polite">
        <div className="flex gap-3 py-4">
          <Eye className="mt-1 size-4 shrink-0 text-brand" aria-hidden />
          <div><dt className="font-medium">{f.seesTitle}</dt><dd className="text-slate-600">{values.history === "yes" ? f.seesHistory : f.sees}</dd></div>
        </div>
        <div className="flex gap-3 py-4">
          <EyeOff className="mt-1 size-4 shrink-0 text-slate-500" aria-hidden />
          <div><dt className="font-medium">{f.seesNotTitle}</dt><dd className="text-slate-600">{f.seesNot}</dd></div>
        </div>
      </dl>

      {error && <Notice tone="error">{error}</Notice>}
      <div className="flex gap-2.5">
        <Button type="submit" size="lg" disabled={working} className="flex-1 sm:flex-none">{working ? f.working : f.submit}</Button>
        <Button asChild size="lg" variant="outline"><Link href="/technicians">{t.common.cancel}</Link></Button>
      </div>
    </Form>
  );
}

function InviteLink({ t, link, name, asset }: { t: T["inviteForm"]; link: string; name: string; asset: string }) {
  const heading = useRef<HTMLHeadingElement>(null);
  // The form has gone, so take screen readers to what replaced it.
  useEffect(() => heading.current?.focus(), []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      toast.success(t.copied);
    } catch {
      toast.error(t.copyFailed);
    }
  }

  return (
    <section className="max-w-xl rounded-xl border bg-card p-5 sm:p-8">
      <h2 ref={heading} tabIndex={-1} className="text-xl font-semibold outline-none [overflow-wrap:anywhere]">{fill(t.readyTitle, { name })}</h2>
      <p className="mt-2 leading-relaxed text-slate-600 [overflow-wrap:anywhere]">{fill(t.readyBody, { asset })}</p>
      <Input readOnly aria-label={t.link} value={link} onFocus={(event) => event.target.select()} className="mt-5 bg-muted" />
      <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
        <Button asChild size="lg">
          <a href={`https://wa.me/?text=${encodeURIComponent(fill(t.message, { asset, link }))}`} target="_blank" rel="noreferrer"><MessageCircle aria-hidden />{t.whatsapp}</a>
        </Button>
        <Button size="lg" variant="outline" onClick={copy}><Copy aria-hidden />{t.copy}</Button>
      </div>
      <p className="mt-5 text-sm leading-relaxed text-muted-foreground">{t.once}</p>
      <Button asChild variant="ghost" className="-ml-4 mt-2"><Link href="/technicians">{t.done}</Link></Button>
    </section>
  );
}
