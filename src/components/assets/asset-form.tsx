"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { createAsset, updateAsset, type AssetFiles } from "@/app/(app)/assets/actions";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Form } from "@/components/ui/form";
import { ChosenFile, FileButton, FileMessage, FormActions, FormSection } from "@/components/ui/form-parts";
import { Input, Textarea } from "@/components/ui/input";
import { Notice } from "@/components/ui/notice";
import { Select } from "@/components/ui/select";
import { fill, type Messages } from "@/i18n";
import type { Category } from "@/lib/assets/data";
import { formatFileSize } from "@/lib/assets/files";
import { checkBill, discardUpload, preparePhoto, uploadFile, type FileProblem } from "@/lib/assets/upload";
import { assetFields, checkAsset, conditions, type AssetField, type AssetInput, type AssetProblems } from "@/lib/assets/validation";
import { warrantyEnd } from "@/lib/scan/form";
import { AssetPhoto } from "./asset-photo";
import { CategoryPicker } from "./category-picker";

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

  /** Covers one year from the purchase date. Without that date there is nothing to count from, so it asks for it. */
  function setOneYearWarranty() {
    const end = warrantyEnd(values.purchase_date, 12);
    if (!end) {
      setProblems((current) => ({ ...current, purchase_date: "needed_for_warranty" }));
      document.getElementById("purchase_date")?.focus();
      return;
    }
    change("warranty_start", values.purchase_date);
    change("warranty_end", end);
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
    <Form onSubmit={onSubmit} className="max-w-3xl">
      <div ref={errorBox}>{error && <Notice tone="error" className="mb-6">{error}</Notice>}</div>

      <FormSection title={f.sections.basics}>
        <CategoryPicker categories={categories} value={values.category_id} label={f.category} error={problem("category_id")} onChange={(id) => change("category_id", id)} />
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
            <ChosenFile name={bill.name} size={formatFileSize(bill.size)} removeLabel={`${f.remove} ${bill.name}`} disabled={busy} onRemove={() => replaceChosen("bill", null)} />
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
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 sm:col-span-2">
          <Button type="button" variant="outline" disabled={busy} aria-describedby="one-year-hint" onClick={setOneYearWarranty}>{f.oneYearWarranty}</Button>
          <p id="one-year-hint" className="text-sm text-muted-foreground">{f.oneYearHint}</p>
        </div>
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

      <FormActions>
        <Button type="submit" size="lg" disabled={busy} className="flex-1 sm:flex-none">
          {stage === "uploading" ? f.uploading : stage === "saving" ? (asset ? t.common.saving : f.submittingNew) : asset ? t.common.save : f.submitNew}
        </Button>
        <Button type="button" size="lg" variant="outline" disabled={busy} onClick={() => router.push(asset ? `/assets/${asset.id}` : "/assets")}>{t.common.cancel}</Button>
      </FormActions>
    </Form>
  );
}
