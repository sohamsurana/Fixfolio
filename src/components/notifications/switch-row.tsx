import { Switch } from "radix-ui";

/** A setting that is on or off, with a line that says what it does. */
export function SwitchRow({ id, label, hint, checked, disabled, onChange }: {
  id: string; label: string; hint: string; checked: boolean; disabled: boolean; onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-5 rounded-xl border bg-card p-5">
      <div className="min-w-0">
        <label htmlFor={id} className="font-medium">{label}</label>
        <p id={`${id}-hint`} className="mt-0.5 text-sm leading-relaxed text-slate-600 [overflow-wrap:anywhere]">{hint}</p>
      </div>
      <Switch.Root
        id={id} checked={checked} onCheckedChange={onChange} disabled={disabled} aria-describedby={`${id}-hint`}
        className="relative h-7 w-12 shrink-0 rounded-full bg-slate-400 transition-colors duration-150 ease-out after:absolute after:-inset-2 data-[state=checked]:bg-brand data-[disabled]:opacity-60"
      >
        <Switch.Thumb className="block size-6 translate-x-0.5 rounded-full bg-white data-[state=checked]:bg-primary-foreground shadow-sm transition-transform duration-150 ease-out data-[state=checked]:translate-x-[1.375rem]" />
      </Switch.Root>
    </div>
  );
}
