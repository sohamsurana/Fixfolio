import type { Category } from "@/lib/assets/data";
import { CategoryIcon } from "./category-icon";

/** A category as a tile around its own radio button or tick box. */
export const categoryTile =
  "flex min-h-20 cursor-pointer select-none flex-col items-center justify-center gap-1.5 rounded-lg border bg-card px-1.5 py-2.5 text-center text-[0.8125rem] leading-tight text-slate-600 transition-[border-color,background-color,transform] duration-150 ease-out hover:border-slate-400 active:scale-[0.97] has-checked:border-brand has-checked:bg-accent has-checked:font-medium has-checked:text-primary has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring";

export function CategoryPicker({ categories, value, label, error, hint, onChange }: {
  categories: Category[]; value: string; label: string; error: string | null; hint?: React.ReactNode; onChange: (id: string) => void;
}) {
  return (
    <fieldset aria-describedby={error ? "category-message" : undefined} className="sm:col-span-2">
      <legend className="mb-2 text-sm font-medium">{label}</legend>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
        {categories.map((category) => (
          <label
            key={category.id}
            className={categoryTile}
          >
            <input type="radio" name="category_id" value={category.id} checked={value === category.id} onChange={() => onChange(category.id)} className="sr-only" />
            <CategoryIcon slug={category.slug} className="size-6" />
            {category.name}
          </label>
        ))}
      </div>
      {error ? <p id="category-message" className="mt-1.5 text-sm text-destructive-foreground">{error}</p> : hint}
    </fieldset>
  );
}
