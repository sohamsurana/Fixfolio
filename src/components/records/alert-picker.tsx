import type { Messages } from "@/i18n";
import { alertChoices } from "@/lib/reminders/schedule";

/** Ticks for how long before a date to be told. Used by reminders and by warranties. */
export function AlertPicker({ legend, value, onChange, t }: {
  legend: string; value: number[]; onChange: (days: number[]) => void; t: Messages["app"]["reminders"];
}) {
  return (
    <fieldset aria-describedby="alerts-message" className="sm:col-span-2">
      <legend className="mb-2 text-sm font-medium">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {alertChoices.map((days) => (
          <label
            key={days}
            className="inline-flex h-11 cursor-pointer select-none items-center gap-2.5 rounded-lg border bg-card px-3.5 text-sm transition-[border-color,background-color] duration-150 ease-out hover:border-slate-400 has-checked:border-brand has-checked:bg-accent has-checked:font-medium has-checked:text-primary has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring"
          >
            <input
              type="checkbox"
              checked={value.includes(days)}
              onChange={(event) => onChange(event.target.checked ? [...value, days] : value.filter((other) => other !== days))}
              className="size-4 accent-brand outline-none"
            />
            {t.alertDays[days]}
          </label>
        ))}
      </div>
      <p id="alerts-message" className="mt-2 text-sm text-muted-foreground">{value.length > 0 ? t.alertsHint : t.alertsNone}</p>
    </fieldset>
  );
}
