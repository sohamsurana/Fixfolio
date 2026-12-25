"use client";

import { FileText, X } from "lucide-react";
import { useState } from "react";
import { Button } from "./button";
import { Field } from "./field";
import { Input } from "./input";

/** The values and problems of a form whose fields are all plain text. */
export function useFields<Name extends string, Problem extends string>(initial: Record<Name, string>, order: readonly Name[]) {
  const [values, setValues] = useState(initial);
  const [problems, setProblems] = useState<Partial<Record<Name, Problem>>>({});
  return {
    values,
    problems,
    change(name: Name, value: string) {
      setValues((current) => ({ ...current, [name]: value }));
      setProblems((current) => ({ ...current, [name]: undefined }));
    },
    /** Marks the fields and moves to the first one, so nobody has to hunt for it. */
    show(found: Partial<Record<Name, Problem>>) {
      setProblems(found);
      const first = order.find((name) => found[name]);
      if (first) requestAnimationFrame(() => document.getElementById(first)?.focus());
    },
  };
}

type Fields<Name extends string> = {
  values: Record<Name, string>;
  problems: Partial<Record<Name, string>>;
  change: (name: Name, value: string) => void;
};

export function TextField<Name extends string>({ fields, name, label, hint, messages, className, ...input }: {
  fields: Fields<Name>;
  name: Name;
  label: string;
  hint?: string;
  /** What to say for each kind of problem. */
  messages: Record<string, string>;
} & Omit<React.ComponentProps<"input">, "name" | "value" | "onChange">) {
  const problem = fields.problems[name];
  return (
    <Field id={name} label={label} hint={hint} error={problem && messages[problem]} className={className}>
      {(control) => (
        <Input {...control} name={name} autoComplete="off" value={fields.values[name]} onChange={(event) => fields.change(name, event.target.value)} {...input} />
      )}
    </Field>
  );
}

export function FormSection({ title, intro, children }: { title: string; intro?: string; children: React.ReactNode }) {
  return (
    <section className="border-t py-7 first-of-type:border-t-0 first-of-type:pt-0">
      <h2 className="text-lg font-semibold">{title}</h2>
      {intro && <p className="mt-1 max-w-prose text-sm leading-relaxed text-slate-600">{intro}</p>}
      <div className="mt-4 grid grid-cols-1 gap-x-5 gap-y-5 sm:grid-cols-2">{children}</div>
    </section>
  );
}

/** Stays within reach at the bottom of the screen while a long form scrolls. */
export function FormActions({ children }: { children: React.ReactNode }) {
  return (
    <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 -mx-4 mt-2 flex gap-2.5 border-t bg-background px-4 py-3 sm:-mx-6 sm:px-6 lg:bottom-0 lg:mx-0 lg:px-0">
      {children}
    </div>
  );
}

export function FileButton({ id, label, accept, disabled, describedBy, onFile }: {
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

export function FileMessage({ id, hint, problem }: { id: string; hint: string; problem?: string }) {
  return (
    <p id={id} role={problem ? "alert" : undefined} className={`mt-1.5 text-sm ${problem ? "text-destructive-foreground" : "text-muted-foreground"}`}>
      {problem ?? hint}
    </p>
  );
}

/** A file that has been picked, with a way to take it back. */
export function ChosenFile({ name, size, removeLabel, disabled, onRemove }: {
  name: string; size: string; removeLabel: string; disabled: boolean; onRemove: () => void;
}) {
  return (
    <div className="flex min-h-11 items-center gap-2.5 rounded-lg border bg-card pl-3">
      <FileText className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      <span className="min-w-0 flex-1 truncate text-sm" title={name}>{name}</span>
      <span className="shrink-0 text-sm tabular-nums text-muted-foreground">{size}</span>
      <Button type="button" variant="ghost" size="icon" disabled={disabled} aria-label={removeLabel} onClick={onRemove}><X aria-hidden /></Button>
    </div>
  );
}
