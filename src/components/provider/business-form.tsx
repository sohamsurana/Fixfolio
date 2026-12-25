"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { saveBusiness, type BusinessResult } from "@/app/provider/actions";
import { CategoryIcon } from "@/components/assets/category-icon";
import { categoryTile } from "@/components/assets/category-picker";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Form } from "@/components/ui/form";
import { FormActions, FormSection, TextField, useFields } from "@/components/ui/form-parts";
import { Input, Textarea } from "@/components/ui/input";
import { Notice } from "@/components/ui/notice";
import { Select } from "@/components/ui/select";
import { citiesIn, indianStates } from "@/content/india";
import type { Messages } from "@/i18n";
import type { Category } from "@/lib/assets/data";
import type { FieldProblem, Problems } from "@/lib/forms/checks";
import { businessFields, checkBusiness, type BusinessField, type BusinessInput } from "@/lib/technicians/validation";

export function BusinessForm({ t, isNew, categories, next, initial, initialCategories }: {
  t: Pick<Messages["app"], "provider" | "profile" | "problems" | "common" | "form" | "databaseUpdate">;
  isNew: boolean;
  categories: Category[];
  /** Where to go after setting up, such as the invitation that led here. */
  next: string;
  initial: BusinessInput;
  initialCategories: string[];
}) {
  const router = useRouter();
  const p = t.provider.profile;
  const fields = useFields<BusinessField, FieldProblem>(initial, businessFields);
  const { values, problems, change } = fields;
  const [chosen, setChosen] = useState(initialCategories);
  const [needsCategory, setNeedsCategory] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function showProblems(result: { problems?: Problems<BusinessField>; needsCategory?: boolean }) {
    const found = result.problems ?? {};
    fields.show(found);
    setNeedsCategory(Boolean(result.needsCategory));
    setError(t.form.fixProblems);
    if (result.needsCategory && Object.keys(found).length === 0) document.querySelector<HTMLElement>("[name=categories]")?.focus();
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (saving) return;
    setError(null);
    setNeedsCategory(false);
    const checked = checkBusiness(values, chosen);
    if (!checked.ok) return showProblems(checked);
    setSaving(true);
    const result: BusinessResult = await saveBusiness(values, chosen).catch(() => ({ ok: false as const }));
    if (result.ok) {
      toast.success(p.saved);
      if (isNew) return router.replace(next);
      setSaving(false);
      return router.refresh();
    }
    setSaving(false);
    if (result.problems || result.needsCategory) showProblems(result);
    else setError(result.databaseBehind ? t.databaseUpdate : t.common.failed);
  }

  const text = { fields, messages: t.problems };
  return (
    <Form onSubmit={onSubmit} className="max-w-3xl">
      <FormSection title={p.sections.business}>
        <TextField {...text} name="business_name" label={p.business} hint={p.businessHint} autoComplete="organization" maxLength={160} className="sm:col-span-2" />
        <TextField {...text} name="contact_phone" label={p.phone} hint={p.phoneHint} type="tel" inputMode="tel" autoComplete="tel" />
        <TextField {...text} name="contact_email" label={p.email} hint={t.common.optional} type="email" autoComplete="email" autoCapitalize="none" />
        <fieldset aria-describedby={needsCategory ? "categories-message" : undefined} className="sm:col-span-2">
          <legend className="mb-2 text-sm font-medium">{p.categories}</legend>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
            {categories.map((category) => (
              <label key={category.id} className={categoryTile}>
                <input
                  type="checkbox" name="categories" checked={chosen.includes(category.id)} className="sr-only"
                  onChange={(event) => {
                    setNeedsCategory(false);
                    setChosen(event.target.checked ? [...chosen, category.id] : chosen.filter((id) => id !== category.id));
                  }}
                />
                <CategoryIcon slug={category.slug} className="size-6" />
                {category.name}
              </label>
            ))}
          </div>
          {needsCategory && <p id="categories-message" className="mt-1.5 text-sm text-destructive-foreground">{p.categoriesRequired}</p>}
        </fieldset>
        <Field id="about" label={p.about} hint={t.common.optional} error={problems.about && t.problems[problems.about]} className="sm:col-span-2">
          {(control) => <Textarea {...control} name="about" maxLength={2000} value={values.about} onChange={(event) => change("about", event.target.value)} className="min-h-24" />}
        </Field>
      </FormSection>
      <FormSection title={p.sections.place}>
        <Field id="state" label={t.profile.state} error={problems.state && t.profile.problems.state_required}>
          {(control) => (
            <Select {...control} name="state" autoComplete="address-level1" value={values.state} onChange={(event) => change("state", event.target.value)}>
              <option value="">{t.profile.chooseState}</option>
              {indianStates.map((state) => <option key={state}>{state}</option>)}
            </Select>
          )}
        </Field>
        <Field id="city" label={t.profile.city} error={problems.city && t.problems[problems.city]}>
          {(control) => (
            <>
              <Input {...control} name="city" list="cities" autoComplete="address-level2" value={values.city} onChange={(event) => change("city", event.target.value)} />
              <datalist id="cities">{citiesIn(values.state).map((city) => <option key={city} value={city} />)}</datalist>
            </>
          )}
        </Field>
        <TextField {...text} name="service_areas" label={p.areas} hint={p.areasHint} className="sm:col-span-2" />
      </FormSection>
      {error && <Notice tone="error" className="mb-4">{error}</Notice>}
      <FormActions><Button type="submit" size="lg" disabled={saving} className="flex-1 sm:flex-none">{saving ? t.common.saving : isNew ? p.submitNew : p.submit}</Button></FormActions>
    </Form>
  );
}
