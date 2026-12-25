import { isUuid } from "@/lib/assets/validation";
import { fieldChecker, type Problems } from "@/lib/forms/checks";

export const documentKinds = ["invoice", "receipt", "warranty_card", "manual", "other"] as const;
export type DocumentKind = (typeof documentKinds)[number];
export const documentFields = ["file_name", "kind", "asset_id", "warranty_id"] as const;
export type DocumentField = (typeof documentFields)[number];
export type DocumentInput = Record<DocumentField, string>;
export type DocumentProblems = Problems<DocumentField>;
export type DocumentValues = { file_name: string; kind: DocumentKind; asset_id: string | null; warranty_id: string | null };

export function checkDocument(input: DocumentInput):
  | { ok: true; document: DocumentValues }
  | { ok: false; problems: DocumentProblems } {
  const check = fieldChecker(input);
  const name = check.text("file_name", 255);
  if (!name) check.report("file_name", "required");
  const kind = check.choice("kind", documentKinds);
  // Papers about the whole home, such as an insurance policy, belong to no asset.
  if (input.asset_id && !isUuid(input.asset_id)) check.report("asset_id", "choice_invalid");
  if (check.hasProblems() || !name || !kind) return { ok: false, problems: check.problems };
  return {
    ok: true,
    document: {
      file_name: name,
      kind,
      asset_id: input.asset_id || null,
      warranty_id: input.asset_id && isUuid(input.warranty_id) ? input.warranty_id : null,
    },
  };
}
