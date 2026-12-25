"use client";

import { CircleCheck, Eye, RotateCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { createAsset, loadAssetInput, updateAsset, type AssetFiles } from "@/app/(app)/assets/actions";
import { readBillWithAi } from "@/app/(app)/assets/scan/actions";
import { CategoryPicker } from "@/components/assets/category-picker";
import { AssetSelect } from "@/components/records/asset-select";
import { useDocumentUpload } from "@/components/records/use-document-upload";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { FormActions, FormSection } from "@/components/ui/form-parts";
import { Input } from "@/components/ui/input";
import { Notice } from "@/components/ui/notice";
import { fill, plural } from "@/i18n";
import type { AssetName, Category } from "@/lib/assets/data";
import { checkAsset, type AssetInput } from "@/lib/assets/validation";
import { checkBillDetails } from "@/lib/documents/validation";
import { formatDate, formatINR } from "@/lib/format";
import { addAiReading } from "@/lib/scan/ai-result";
import { billToReadings, fillForm, warrantyEnd, type ScanField, type ScanInput } from "@/lib/scan/form";
import { groupRows } from "@/lib/scan/layout";
import type { ScannedBill } from "@/lib/scan/read-file";
import type { BillReading, Place } from "@/lib/scan/types";
import { BillStrip } from "./bill-strip";
import { BillView } from "./bill-view";
import type { ScanLabels } from "./scan-flow";

const fieldOrder: ScanField[] = [
  "category_id", "name", "brand", "model_number", "serial_number", "purchase_date", "purchase_price", "seller_name",
  "invoice_number", "tax_amount", "warranty_start", "warranty_end",
];
type Problems = Partial<Record<ScanField, string>>;

const sameValue = (field: ScanField, a: string, b: string) =>
  field === "purchase_price" || field === "tax_amount" ? Number(a.replace(/[₹,\s]/g, "")) === Number(b) : a.trim().toLowerCase() === b.trim().toLowerCase();

/** The step where a person confirms what was read. Nothing has been saved or sent when it opens. */
export function ScanReview({ t, headingRef, file, scanned, read, categories, assets, householdId, today, aiReady, onTurn, onReset }: {
  t: ScanLabels;
  headingRef: React.Ref<HTMLHeadingElement>;
  file: File;
  scanned: ScannedBill;
  read: BillReading;
  categories: Category[];
  assets: AssetName[];
  householdId: string;
  today: string;
  aiReady: boolean;
  onTurn: () => void;
  onReset: () => void;
}) {
  const router = useRouter();
  const s = t.scan;
  const f = t.form;
  const [bill, setBill] = useState(read);
  const [product, setProduct] = useState(0);
  const [assetId, setAssetId] = useState("");
  const [saved, setSaved] = useState<AssetInput | undefined>();
  const readings = billToReadings(bill, bill.products[product], categories);
  const [values, setValues] = useState<ScanInput>(() => fillForm(readings));
  /** Fields that the person has changed. The bill no longer has a say in those. */
  const [touched, setTouched] = useState<Partial<Record<ScanField, true>>>({});
  const [problems, setProblems] = useState<Problems>({});
  const [place, setPlace] = useState<Place | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [stage, setStage] = useState<"idle" | "loading" | "uploading" | "saving">("idle");
  const [ai, setAi] = useState<"ready" | "working" | "done" | "limit" | "failed">("ready");
  /** The end date worked out from the length of cover on the bill. */
  const [workedOut, setWorkedOut] = useState<string | null>(null);
  const upload = useDocumentUpload(householdId, file);
  const busy = stage !== "idle" || ai === "working";

  const found = Object.keys(readings).length;
  const toCheck = Object.values(readings).filter((reading) => !reading.sure).length;

  /** Fills the form again from a new reading, and keeps what the person typed. */
  function refill(nextBill: BillReading, nextProduct: number, nextSaved: AssetInput | undefined, keep = touched) {
    const filled = fillForm(billToReadings(nextBill, nextBill.products[nextProduct], categories), nextSaved);
    setValues((current) => Object.fromEntries(Object.entries(filled).map(([field, value]) =>
      [field, keep[field as ScanField] ? current[field as ScanField] : value])) as ScanInput);
    setProblems({});
    setPlace(null);
  }

  function change(field: ScanField, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setTouched((current) => ({ ...current, [field]: true }));
    setProblems((current) => ({ ...current, [field]: undefined }));
  }

  function chooseProduct(index: number) {
    setProduct(index);
    // Another product has its own details, so changes made to the last one don't carry over.
    const keep = { ...touched };
    for (const field of ["category_id", "name", "brand", "model_number", "serial_number", "purchase_price"] as const) delete keep[field];
    setTouched(keep);
    refill(bill, index, saved, keep);
  }

  async function chooseAsset(id: string) {
    setAssetId(id);
    setError(null);
    if (!id) {
      setSaved(undefined);
      return refill(bill, product, undefined);
    }
    setStage("loading");
    const input = await loadAssetInput(id).catch(() => null);
    setStage("idle");
    if (!input) {
      setAssetId("");
      setSaved(undefined);
      refill(bill, product, undefined);
      return setError(t.common.failed);
    }
    setSaved(input);
    setTouched({});
    refill(bill, product, input, {});
  }

  async function readAgain() {
    setAi("working");
    const text = groupRows(scanned.words).map((row) => row.cells.map((cell) => cell.text).join("  ")).join("\n");
    const result = await readBillWithAi(text).catch(() => ({ ok: false as const, reason: "failed" as const }));
    if (!result.ok) return setAi(result.reason === "limit" ? "limit" : "failed");
    const next = addAiReading(bill, result.bill, scanned.words, scanned.pages, scanned.fromPhoto);
    const index = product < next.products.length ? product : 0;
    setBill(next);
    setProduct(index);
    refill(next, index, saved);
    setAi("done");
  }

  function setWarranty(months: number) {
    const end = warrantyEnd(values.purchase_date, months);
    if (!end) return document.getElementById("purchase_date")?.focus();
    change("warranty_start", values.purchase_date);
    change("warranty_end", end);
    setWorkedOut(end);
  }

  function show(next: Problems) {
    setProblems(next);
    setError(f.fixProblems);
    const first = fieldOrder.find((field) => next[field]);
    const target = first === "category_id" ? document.querySelector<HTMLElement>("input[name=category_id]") : first && document.getElementById(first);
    if (target) requestAnimationFrame(() => target.focus());
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError(null);
    const checked = checkAsset(values, today);
    const details = checkBillDetails(values);
    if (!checked.ok || !details.ok) {
      return show({
        ...(!checked.ok && Object.fromEntries(Object.entries(checked.problems).map(([field, problem]) => [field, f.problems[problem]]))),
        ...(!details.ok && Object.fromEntries(Object.entries(details.problems).map(([field, problem]) => [field, t.problems[problem]]))),
      });
    }
    try {
      setStage("uploading");
      const uploaded = await upload.upload();
      if (!uploaded) {
        setError(fill(f.fileProblems.upload, { file: file.name }));
        return setStage("idle");
      }
      setStage("saving");
      const end = values.warranty_end;
      const files: AssetFiles = {
        bill: { ...uploaded, invoice_number: values.invoice_number, tax_amount: values.tax_amount },
        warrantyFromBill: Boolean(end) && (end === workedOut || end === readings.warranty_end?.value),
      };
      const result = assetId ? await updateAsset(assetId, values, files) : await createAsset(values, files);
      if (result.ok) {
        toast.success(assetId ? f.saved : fill(f.added, { name: values.name.trim() }));
        router.push(`/assets/${result.id}`);
        return;
      }
      if (result.problems) show(Object.fromEntries(Object.entries(result.problems).map(([field, problem]) => [field, f.problems[problem]])));
      else setError(t.common.failed);
    } catch {
      setError(t.common.failed);
    }
    setStage("idle");
  }

  const display = (field: ScanField, value: string) =>
    field === "purchase_price" || field === "tax_amount" ? formatINR(Number(value))
      : field === "category_id" ? categories.find((category) => category.id === value)?.name ?? value
        : /_date$|^warranty_/.test(field) ? formatDate(value) : value;

  /** Says where a field's value came from, and shows that spot when it needs a look. */
  function origin(field: ScanField) {
    const reading = readings[field];
    if (!reading) return values[field] || saved || field === "category_id" ? null : <p className="mt-1.5 text-sm text-muted-foreground">{s.missing}</p>;
    const strip = <BillStrip page={scanned.pages[reading.place.page]} place={reading.place} label={fill(s.onBill, { text: reading.source })} className="mt-1.5" />;
    if (!sameValue(field, values[field], reading.value)) {
      // The person's own change needs no comment. A saved detail that disagrees with the bill does.
      if (touched[field] || !saved) return null;
      return (
        <div className="mt-1.5 text-sm">
          <p className="flex flex-wrap items-center gap-x-2 text-slate-600">
            <span className="[overflow-wrap:anywhere]">{fill(s.differs, { value: display(field, reading.value) })}</span>
            <button type="button" onClick={() => change(field, reading.value)} className="py-1 font-medium text-brand hover:underline">{s.use}</button>
          </p>
          {strip}
        </div>
      );
    }
    if (reading.sure) return <p className="mt-1.5 flex items-center gap-1.5 text-sm text-success-foreground"><CircleCheck className="size-3.5 shrink-0" aria-hidden />{s.fromBill}</p>;
    return (
      <div className="mt-1.5">
        <p className="flex items-center gap-1.5 text-sm font-medium text-warning-foreground"><Eye className="size-3.5 shrink-0" aria-hidden />{s.check}</p>
        {strip}
      </div>
    );
  }

  const text = (field: ScanField, label: string, { className, ...input }: React.ComponentProps<"input"> = {}) => (
    <div className={className}>
      <Field id={field} label={label} error={problems[field]}>
        {(control) => (
          <Input
            {...control} name={field} autoComplete="off" value={values[field]} {...input}
            aria-describedby={problems[field] ? control["aria-describedby"] : `${field}-origin`}
            onFocus={() => setPlace(readings[field]?.place ?? null)}
            onChange={(event) => change(field, event.target.value)}
          />
        )}
      </Field>
      {!problems[field] && <div id={`${field}-origin`}>{origin(field)}</div>}
    </div>
  );
  const code = { autoCapitalize: "characters", autoCorrect: "off", spellCheck: false } as const;

  const months = bill.warrantyMonths;
  const lengthOf = (count: number) => (count % 12 === 0 ? plural(t.units.year, count / 12) : plural(t.units.month, count));

  return (
    <div className="grid items-start gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,25rem)]">
      <div className="min-w-0 lg:order-2 lg:sticky lg:top-6">
        <details className="group lg:hidden">
          <summary className="flex h-11 w-fit items-center rounded-lg border border-input bg-card px-4 text-sm font-medium">{s.showBill}</summary>
          <div className="mt-3 max-h-[60dvh]"><BillView pages={scanned.pages} place={place} pageLabel={s.billImage} /></div>
        </details>
        <div className="hidden max-h-[calc(100dvh-9rem)] lg:block"><BillView pages={scanned.pages} place={place} pageLabel={s.billImage} /></div>
        <div className="mt-2 flex flex-wrap gap-1">
          <Button variant="ghost" size="sm" disabled={busy} onClick={onTurn}><RotateCw aria-hidden />{s.turn}</Button>
          <Button variant="ghost" size="sm" disabled={busy} onClick={onReset}>{s.another}</Button>
        </div>
      </div>

      <form onSubmit={onSubmit} noValidate className="min-w-0 lg:order-1">
        <h2 ref={headingRef} tabIndex={-1} className="text-xl font-semibold outline-none">{s.review}</h2>
        <p className="mb-6 mt-1 leading-relaxed text-slate-600">
          {found === 0 ? s.nothing : `${plural(s.found, found)} ${toCheck > 0 ? plural(s.toCheck, toCheck) : s.allClear}`}
          {scanned.morePages && ` ${s.morePages}`}
        </p>

        {bill.products.length > 1 && (
          <fieldset className="mb-6">
            <legend className="mb-2 text-sm font-medium">{fill(s.products, { count: bill.products.length })}</legend>
            <div className="divide-y rounded-lg border bg-card">
              {bill.products.map((item, index) => (
                <label key={index} className="flex min-h-12 cursor-pointer items-start gap-3 px-3.5 py-3 text-[0.9375rem] has-checked:bg-accent has-disabled:opacity-60">
                  <input type="radio" name="product" checked={product === index} disabled={busy} onChange={() => chooseProduct(index)} className="mt-1 size-4 shrink-0 accent-brand" />
                  <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{item.name?.value ?? s.unnamed}</span>
                  {item.price && <span className="shrink-0 tabular-nums text-slate-600">{formatINR(item.price.value)}</span>}
                </label>
              ))}
            </div>
          </fieldset>
        )}

        {assets.length > 0 && (
          <div className="mb-7">
            <AssetSelect assets={assets} value={assetId} label={s.saveTo} none={s.newAsset} disabled={busy} onChange={(id) => void chooseAsset(id)} />
            {stage === "loading" && <p role="status" className="mt-1.5 text-sm text-muted-foreground">{fill(s.loadingAsset, { name: assets.find(({ id }) => id === assetId)?.name ?? "" })}</p>}
            {saved && <p className="mt-1.5 text-sm text-muted-foreground">{s.keptHint}</p>}
          </div>
        )}

        <fieldset disabled={stage === "loading"} className="min-w-0">
          <FormSection title={s.sections.product}>
            {text("name", f.name, { className: "sm:col-span-2" })}
            {text("brand", f.brand)}
            {text("model_number", f.modelNumber, code)}
            {text("serial_number", f.serialNumber, code)}
            <CategoryPicker
              categories={categories} value={values.category_id} label={f.category} error={problems.category_id ?? null}
              hint={origin("category_id")} onChange={(id) => change("category_id", id)}
            />
          </FormSection>

          <FormSection title={s.sections.purchase}>
            {text("purchase_date", f.purchaseDate, { type: "date", max: today })}
            {text("purchase_price", f.purchasePrice, { inputMode: "decimal" })}
            {text("seller_name", f.sellerName, { className: "sm:col-span-2" })}
            {text("invoice_number", t.documents.billNumber, code)}
            {text("tax_amount", t.documents.tax, { inputMode: "decimal" })}
          </FormSection>

          <FormSection title={s.sections.warranty} intro={months || readings.warranty_end ? s.warrantyFound : s.warrantyBlank}>
            {months && (
              <div className="text-sm sm:col-span-2">
                <p className="text-slate-600">{s.warrantyLength}</p>
                <BillStrip page={scanned.pages[months.place.page]} place={months.place} label={fill(s.onBill, { text: months.source })} className="mt-1.5" />
                <div className="mt-3 flex flex-wrap gap-2">
                  {months.value.map((count) => (
                    <Button key={count} type="button" variant="outline" size="sm" onClick={() => setWarranty(count)}>{fill(s.warrantySet, { length: lengthOf(count) })}</Button>
                  ))}
                </div>
                {(months.value.length > 1 || !values.purchase_date) && <p className="mt-2 text-muted-foreground">{values.purchase_date ? s.warrantyMany : s.warrantyNeedsDate}</p>}
              </div>
            )}
            {text("warranty_start", f.warrantyStart, { type: "date" })}
            {text("warranty_end", f.warrantyEnd, { type: "date" })}
          </FormSection>
        </fieldset>

        {aiReady && (
          <section className="mb-6 rounded-xl border bg-card p-4">
            <h2 className="font-semibold">{s.ai.title}</h2>
            <p className="mt-1 text-sm leading-relaxed text-slate-600">{s.ai.body}</p>
            {(ai === "ready" || ai === "working" || ai === "failed") && (
              <Button type="button" variant="outline" className="mt-3" disabled={busy} onClick={() => void readAgain()}>{ai === "working" ? s.ai.working : s.ai.action}</Button>
            )}
            {ai !== "ready" && ai !== "working" && <Notice tone={ai === "done" ? "success" : "info"} className="mt-3">{s.ai[ai]}</Notice>}
          </section>
        )}

        {error && <Notice tone="error" className="mb-4">{error}</Notice>}
        <FormActions>
          <Button type="submit" size="lg" disabled={busy} className="flex-1 sm:flex-none">
            {stage === "uploading" ? f.uploading : stage === "saving" ? t.common.saving : assetId ? s.submitExisting : s.submitNew}
          </Button>
          <Button type="button" size="lg" variant="outline" disabled={busy} onClick={() => router.push("/assets")}>{t.common.cancel}</Button>
        </FormActions>
      </form>
    </div>
  );
}
