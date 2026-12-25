import { useState } from "react";
import { checkBill, discardUpload, uploadFile, type FileProblem } from "@/lib/assets/upload";

/** `path` is filled in once the file is uploaded, so trying again doesn't send it twice. */
type Chosen = { file: File; path?: string };

/** One bill, card or receipt, sent straight to private storage when the form is saved. */
export function useDocumentUpload(householdId: string, initial?: File) {
  const [chosen, setChosen] = useState<Chosen | null>(initial ? { file: initial } : null);
  const [problem, setProblem] = useState<FileProblem | "missing" | null>(null);

  function replace(next: Chosen | null) {
    if (chosen?.path) void discardUpload("documents", chosen.path);
    setChosen(next);
    setProblem(null);
  }

  return {
    file: chosen?.file ?? null,
    problem,
    setProblem,
    choose(file: File | undefined) {
      if (!file) return;
      const found = checkBill(file);
      if (found) setProblem(found);
      else replace({ file });
    },
    clear: () => replace(null),
    /** Resolves to null if the file did not arrive. Call it only when a file is chosen. */
    async upload() {
      if (!chosen) return null;
      const path = chosen.path ?? (await uploadFile("documents", householdId, chosen.file));
      if (!path) return null;
      setChosen({ ...chosen, path });
      return { path, name: chosen.file.name };
    },
  };
}
