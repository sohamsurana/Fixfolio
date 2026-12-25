"use client";

import { FileText, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { createAsset, updateAsset, type AssetFiles } from "@/app/(app)/assets/actions";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { Notice } from "@/components/ui/notice";
import { Select } from "@/components/ui/select";
import { fill, type Messages } from "@/i18n";
import type { Category } from "@/lib/assets/data";
import { formatFileSize } from "@/lib/assets/files";
import { checkBill, discardUpload, preparePhoto, uploadFile, type FileProblem } from "@/lib/assets/upload";
import { assetFields, checkAsset, conditions, type AssetField, type AssetInput, type AssetProblems } from "@/lib/assets/validation";
import { AssetPhoto } from "./asset-photo";
import { CategoryIcon } from "./category-icon";

/** A chosen file. `path` is filled in once it is uploaded, so trying again doesn't send it twice. */
type Chosen = { file: Blob; name: string; size: number; preview?: string; path?: string };

export function AssetForm({ t, categories, householdId, today, initial, asset }: {
  t: Pick<Messages["app"], "form" | "common" | "conditions">;
  categories: Category[];
  householdId: string;
  today: string;
  initial: AssetInput;
  /** Set when editing. */
  asset?: { id: string; imageUrl: string | null; billCount: number };
}) {
  const router = useRouter();
  const [values, setValues] = useState(initial);
  const [problems, setProblems] = useState<AssetProblems>({});
  const [photo, setPhoto] = useState<Chosen | null>(null);
  const [photoRemoved, setPhotoRemoved] = useState(false);
  const [bill, setBill] = useState<Chosen | null>(null);
  const [fileProblems, setFileProblems] = useState<{ photo?: FileProblem; bill?: FileProblem }>({});
  const [error, setError] = useState<string | null>(null);
  const [stage, setStage] = useState<"idle" | "uploading" | "saving">("idle");
  const errorBox = useRef<HTMLDivElement>(null);
  const busy = stage !== "idle";
  const f = t.form;

  useEffect(() => {
    const preview = photo?.preview;
    return () => { if (preview) URL.revokeObjectURL(preview); };
  }, [photo?.preview]);

  useEffect(() => {
    if (error) errorBox.current?.scrollIntoView({ block: "center" });
  }, [error]);

  function change(field: AssetField, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setProblems((current) => ({ ...current, [field]: undefined }));
  }

  function replaceChosen(kind: "photo" | "bill", next: Chosen | null) {
    const old = kind === "photo" ? photo : bill;
    if (old?.path) void discardUpload(kind === "photo" ? "asset-images" : "documents", old.path);
    (kind === "photo" ? setPhoto : setBill)(next);
    setFileProblems((current) => ({ ...current, [kind]: undefined }));
  }

  async function choosePhoto(file: File | undefined) {
    if (!file) return;
    const prepared = await preparePhoto(file);
    if (typeof prepared === "string") return setFileProblems((current) => ({ ...current, photo: prepared }));
    replaceChosen("photo", { file: prepared, name: file.name, size: prepared.size, preview: URL.createObjectURL(prepared) });
    setPhotoRemoved(false);
  }

  function chooseBill(file: File | undefined) {
    if (!file) return;
    const problem = checkBill(file);
    if (problem) return setFileProblems((current) => ({ ...current, bill: problem }));
    replaceChosen("bill", { file, name: file.name, size: file.size });
  }

  function showProblems(found: AssetProblems) {
    setProblems(found);
    setError(f.fixProblems);
    const first = assetFields.find((field) => found[field]);
    // The category is a group of choices, so go to the first one.
    const target = first === "category_id" ? document.querySelector<HTMLElement>("input[name=category_id]") : first && document.getElementById(first);
    if (target) requestAnimationFrame(() => target.focus());
  }

  /** Uploads whatever is not uploaded yet. Returns null if a file did not arrive. */
  async function uploadChosen(): Promise<AssetFiles | null> {
    const files: AssetFiles = photoRemoved && !photo ? { photo: null } : {};
    if (photo) {
      const path = photo.path ?? (await uploadFile("asset-images", householdId, photo.file));
      if (!path) return uploadFailed(photo.name);
      setPhoto({ ...photo, path });
      files.photo = path;
    }
    if (bill) {
      const path = bill.path ?? (await uploadFile("documents", householdId, bill.file));
      if (!path) return uploadFailed(bill.name);
      setBill({ ...bill, path });
      files.bill = { path, name: bill.name };
    }
    return files;
  }

  function uploadFailed(name: string) {
    setError(fill(f.fileProblems.upload, { file: name }));
    return null;
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError(null);
    const checked = checkAsset(values, today);
    if (!checked.ok) return showProblems(checked.problems);

    try {
      if (photo || bill) setStage("uploading");
      const files = await uploadChosen();
      if (!files) return setStage("idle");
      setStage("saving");
      const result = asset ? await updateAsset(asset.id, values, files) : await createAsset(values, files);
      if (result.ok) {
        toast.success(asset ? f.saved : fill(f.added, { name: values.name.trim() }));
        router.push(`/assets/${result.id}`);
        return;
      }
      if (result.problems) showProblems(result.problems);
      else setError(t.common.failed);
    } catch {
      setError(t.common.failed);
    }
    setStage("idle");
  }

  const problem = (field: AssetField) => (problems[field] ? f.problems[problems[field]] : null);
  const text = (field: AssetField, label: string, props: React.ComponentProps<"input"> & { hint?: string; className?: string } = {}) => {
    const { hint, className, ...input } = props;
    return (
      <Field id={field} label={label} hint={hint} error={problem(field)} className={className}>
        {(control) => (
          <Input {...control} name={field} autoComplete="off" value={values[field]} onChange={(event) => change(field, event.target.value)} {...input} />
        )}
      </Field>
    );
  };

  const selected = categories.find((category) => category.id === values.category_id);
  const savedPhoto = asset?.imageUrl && !photoRemoved ? asset.imageUrl : null;

  return (
    <form onSubmit={onSubmit} noValidate className="max-w-3xl">
      <div ref={errorBox}>{error && <Notice tone="error" className="mb-6">{error}</Notice>}</div>

      <FormSection title={f.sections.basics}>
        <fieldset aria-describedby={problem("category_id") ? "category-message" : undefined} className="sm:col-span-2">
          <legend className="mb-2 text-sm font-medium">{f.category}</legend>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
            {categories.map((category) => (
              <label
                key={category.id}
                className="flex min-h-20 cursor-pointer select-none flex-col items-center justify-center gap-1.5 rounded-lg border bg-card px-1.5 py-2.5 text-center text-[0.8125rem] leading-tight text-slate-600 transition-[border-color,background-color,transform] duration-150 ease-out hover:border-slate-400 active:scale-[0.97] has-checked:border-brand has-checked:bg-accent has-checked:font-medium has-checked:text-primary has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring"
              >
                <input type="radio" name="category_id" value={category.id} checked={values.category_id === category.id} onChange={() => change("category_id", category.id)} className="sr-only" />
                <CategoryIcon slug={category.slug} className="size-6" />
                {category.name}
              </label>
            ))}
          </div>
          {problem("category_id") && <p id="category-message" className="mt-1.5 text-sm text-destructive-foreground">{problem("category_id")}</p>}
        </fieldset>
        {text("name", f.name, { hint: f.nameHint, className: "sm:col-span-2" })}
        {text("brand", f.brand)}
        {text("model_number", f.modelNumber, { autoCapitalize: "characters", autoCorrect: "off", spellCheck: false })}
        {text("serial_number", f.serialNumber, { hint: f.serialHint, autoCapitalize: "characters", autoCorrect: "off", spellCheck: false })}
      </FormSection>

      <FormSection title={f.sections.files}>
        <div>
          <p className="mb-1.5 text-sm font-medium">{f.photo}</p>
          <div className="flex items-center gap-4">
            <AssetPhoto url={photo?.preview ?? savedPhoto} slug={selected?.slug ?? "other"} className="size-20" />
            <div className="flex flex-wrap gap-2">
              <FileButton id="photo" accept="image/jpeg,image/png,image/webp" onFile={choosePhoto} disabled={busy} describedBy="photo-message" label={photo || savedPhoto ? f.changePhoto : f.choosePhoto} />
              {(photo || savedPhoto) && (
                <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => { replaceChosen("photo", null); setPhotoRemoved(true); }}>{f.remove}</Button>
              )}
            </div>
          </div>
          <FileMessage id="photo-message" hint={f.photoHint} problem={fileProblems.photo && f.fileProblems[fileProblems.photo]} />
        </div>
        <div>
          <p className="mb-1.5 text-sm font-medium">{f.bill}</p>
          {bill ? (
            <div className="flex min-h-11 items-center gap-2.5 rounded-lg border bg-card pl-3">
              <FileText className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              <span className="min-w-0 flex-1 truncate text-sm" title={bill.name}>{bill.name}</span>
              <span className="shrink-0 text-sm tabular-nums text-muted-foreground">{formatFileSize(bill.size)}</span>
              <Button type="button" variant="ghost" size="icon" disabled={busy} aria-label={`${f.remove} ${bill.name}`} onClick={() => replaceChosen("bill", null)}><X aria-hidden /></Button>
            </div>
          ) : (
            <FileButton id="bill" accept="application/pdf,image/jpeg,image/png" onFile={chooseBill} disabled={busy} describedBy="bill-message" label={asset?.billCount ? f.addBill : f.chooseBill} />
          )}
          <FileMessage id="bill-message" hint={f.billHint} problem={fileProblems.bill && f.fileProblems[fileProblems.bill]} />
        </div>
      </FormSection>

      <FormSection title={f.sections.purchase}>
        {text("purchase_date", f.purchaseDate, { type: "date", max: today })}
        {text("purchase_price", f.purchasePrice, { inputMode: "decimal" })}
        {text("seller_name", f.sellerName, { hint: f.sellerHint })}
        {text("purchase_location", f.purchaseLocation)}
      </FormSection>

      <FormSection title={f.sections.warranty} intro={f.warrantyIntro}>
        {text("warranty_start", f.warrantyStart, { type: "date" })}
        {text("warranty_end", f.warrantyEnd, { type: "date" })}
      </FormSection>

      <FormSection title={f.sections.condition}>
        <Field id="condition" label={f.condition} error={problem("condition")}>
          {(control) => (
            <Select {...control} name="condition" value={values.condition} onChange={(event) => change("condition", event.target.value)}>
              <option value="">{f.chooseCondition}</option>
              {conditions.map((condition) => <option key={condition} value={condition}>{t.conditions[condition]}</option>)}
            </Select>
          )}
        </Field>
        {text("expected_resale_price", f.resalePrice, { inputMode: "decimal", hint: f.resaleHint })}
      </FormSection>

      <FormSection title={f.sections.notes}>
        <Field id="notes" label={f.notes} error={problem("notes")} className="sm:col-span-2 [&>div:first-child]:sr-only">
          {(control) => <Textarea {...control} name="notes" value={values.notes} onChange={(event) => change("notes", event.target.value)} />}
        </Field>
      </FormSection>

      <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 -mx-4 mt-2 flex gap-2.5 border-t bg-background px-4 py-3 sm:-mx-6 sm:px-6 lg:bottom-0 lg:mx-0 lg:px-0">
        <Button type="submit" size="lg" disabled={busy} className="flex-1 sm:flex-none">
          {stage === "uploading" ? f.uploading : stage === "saving" ? (asset ? t.common.saving : f.submittingNew) : asset ? t.common.save : f.submitNew}
        </Button>
        <Button type="button" size="lg" variant="outline" disabled={busy} onClick={() => router.push(asset ? `/assets/${asset.id}` : "/assets")}>{t.common.cancel}</Button>
      </div>
    </form>
  );
}

function FormSection({ title, intro, children }: { title: string; intro?: string; children: React.ReactNode }) {
  return (
    <section className="border-t py-7 first-of-type:border-t-0 first-of-type:pt-0">
      <h2 className="text-lg font-semibold">{title}</h2>
      {intro && <p className="mt-1 max-w-prose text-sm leading-relaxed text-slate-600">{intro}</p>}
      <div className="mt-4 grid gap-x-5 gap-y-5 sm:grid-cols-2">{children}</div>
    </section>
  );
}

function FileButton({ id, label, accept, disabled, describedBy, onFile }: {
  id: string; label: string; accept: string; disabled: boolean; describedBy: string; onFile: (file: File | undefined) => void;
}) {
  return (
    <span className="relative inline-flex">
      <input
        id={id}
        type="file"
        accept={accept}
        disabled={disabled}
        aria-describedby={describedBy}
        onChange={(event) => {
          onFile(event.target.files?.[0]);
          // So that choosing the same file again still counts as a change.
          event.target.value = "";
        }}
        className="peer sr-only"
      />
      <label
        htmlFor={id}
        className="inline-flex h-11 cursor-pointer select-none items-center rounded-lg border border-input bg-card px-4 text-sm font-medium transition-[background-color,transform] duration-150 ease-out hover:bg-muted active:scale-[0.97] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring peer-disabled:pointer-events-none peer-disabled:opacity-60"
      >
        {label}
      </label>
    </span>
  );
}

function FileMessage({ id, hint, problem }: { id: string; hint: string; problem?: string }) {
  return (
    <p id={id} role={problem ? "alert" : undefined} className={`mt-1.5 text-sm ${problem ? "text-destructive-foreground" : "text-muted-foreground"}`}>
      {problem ?? hint}
    </p>
  );
}
