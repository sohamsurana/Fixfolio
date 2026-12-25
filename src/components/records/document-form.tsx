"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { addDocument, updateDocument } from "@/app/(app)/documents/actions";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Form } from "@/components/ui/form";
import { ChosenFile, FileButton, FileMessage, FormActions, TextField, useFields } from "@/components/ui/form-parts";
import { Notice } from "@/components/ui/notice";
import { Select } from "@/components/ui/select";
import { fill, type Messages } from "@/i18n";
import type { AssetName } from "@/lib/assets/data";
import { formatFileSize } from "@/lib/assets/files";
import { checkDocument, documentFields, documentKinds, isBill, type DocumentInput } from "@/lib/documents/validation";
import type { FieldProblem } from "@/lib/forms/checks";
import { AssetSelect } from "./asset-select";
import { useDocumentUpload } from "./use-document-upload";

export function DocumentForm({ t, assets, householdId, initial, id, backTo }: {
  t: Pick<Messages["app"], "documents" | "documentKinds" | "records" | "problems" | "common" | "form">;
  assets: AssetName[];
  householdId: string;
  initial: DocumentInput;
  /** Set when editing. The file itself stays as it is. */
  id?: string;
  backTo: string;
}) {
  const router = useRouter();
  const d = t.documents;
  const fields = useFields<(typeof documentFields)[number], FieldProblem>(initial, documentFields);
  const { values, change, problems } = fields;
  const upload = useDocumentUpload(householdId);
  const [error, setError] = useState<string | null>(null);
  const [stage, setStage] = useState<"idle" | "uploading" | "saving">("idle");
  const busy = stage !== "idle";

  function choose(file: File | undefined) {
    upload.choose(file);
    // The file's own name is a fair start. Anything already typed stays.
    if (file && (!values.file_name.trim() || values.file_name === upload.file?.name)) change("file_name", file.name);
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError(null);
    if (!id && !upload.file) return upload.setProblem("missing");
    const checked = checkDocument(values);
    if (!checked.ok) return fields.show(checked.problems);
    try {
      let result;
      if (id) {
        setStage("saving");
        result = await updateDocument(id, values);
      } else {
        setStage("uploading");
        const uploaded = await upload.upload();
        if (!uploaded) {
          setError(fill(t.form.fileProblems.upload, { file: values.file_name }));
          return setStage("idle");
        }
        setStage("saving");
        result = await addDocument(values, uploaded.path);
      }
      if (result.ok) {
        toast.success(d.saved);
        router.push(backTo);
        return;
      }
      if (result.problems) fields.show(result.problems);
      else setError(t.common.failed);
    } catch {
      setError(t.common.failed);
    }
    setStage("idle");
  }

  const fileProblem = upload.problem === "missing" ? d.fileRequired : upload.problem ? t.form.fileProblems[upload.problem] : undefined;
  return (
    <Form onSubmit={onSubmit} className="max-w-3xl">
      <div className="grid gap-5 pb-6 sm:grid-cols-2">
        {!id && (
          <div className="sm:col-span-2">
            <p className="mb-1.5 text-sm font-medium">{d.file}</p>
            {upload.file ? (
              <ChosenFile name={upload.file.name} size={formatFileSize(upload.file.size)} removeLabel={`${t.form.remove} ${upload.file.name}`} disabled={busy} onRemove={upload.clear} />
            ) : (
              <FileButton id="file" accept="application/pdf,image/jpeg,image/png" onFile={choose} disabled={busy} describedBy="file-message" label={d.chooseFile} />
            )}
            <FileMessage id="file-message" hint={d.fileHint} problem={fileProblem} />
          </div>
        )}
        <TextField fields={fields} messages={t.problems} name="file_name" label={d.name} maxLength={255} />
        <Field id="kind" label={d.kind} error={problems.kind && t.problems[problems.kind]}>
          {(control) => (
            <Select {...control} name="kind" value={values.kind} onChange={(event) => change("kind", event.target.value)}>
              {documentKinds.map((kind) => <option key={kind} value={kind}>{t.documentKinds[kind]}</option>)}
            </Select>
          )}
        </Field>
        {isBill(values.kind) && (
          <>
            <TextField fields={fields} messages={t.problems} name="invoice_number" label={d.billNumber} maxLength={60} autoCapitalize="characters" autoCorrect="off" spellCheck={false} />
            <TextField fields={fields} messages={t.problems} name="tax_amount" label={d.tax} inputMode="decimal" />
          </>
        )}
        <AssetSelect
          assets={assets} value={values.asset_id} label={t.records.asset} none={d.noAsset} className="sm:col-span-2"
          // A warranty belongs to one asset, so the link to it can't follow the paper elsewhere.
          onChange={(value) => { change("asset_id", value); change("warranty_id", value === initial.asset_id ? initial.warranty_id : ""); }}
          error={problems.asset_id && t.problems[problems.asset_id]}
        />
      </div>
      {error && <Notice tone="error" className="mb-4">{error}</Notice>}
      <FormActions>
        <Button type="submit" size="lg" disabled={busy} className="flex-1 sm:flex-none">
          {stage === "uploading" ? d.uploading : stage === "saving" ? d.submitting : d.submit}
        </Button>
        <Button type="button" size="lg" variant="outline" disabled={busy} onClick={() => router.push(backTo)}>{t.common.cancel}</Button>
      </FormActions>
    </Form>
  );
}
