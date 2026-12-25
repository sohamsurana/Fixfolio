"use client";

import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { citiesIn, indianStates } from "@/content/india";
import type { Messages } from "@/i18n";
import type { ProfileField, ProfileInput, ProfileProblem, ProfileProblems } from "@/lib/profile/validation";

export type ProfileFormProps = {
  t: Messages["app"]["profile"];
  values: ProfileInput;
  problems: ProfileProblems;
  onChange: (field: ProfileField, value: string) => void;
};

const message = (t: ProfileFormProps["t"], problem?: ProfileProblem) => (problem ? t.problems[problem] : null);

export function PersonFields({ t, values, problems, onChange, email }: ProfileFormProps & { email: string }) {
  return (
    <>
      <Field id="full_name" label={t.fullName} error={message(t, problems.full_name)}>
        {(field) => <Input {...field} name="full_name" autoComplete="name" value={values.full_name} onChange={(e) => onChange("full_name", e.target.value)} />}
      </Field>
      <Field id="phone" label={t.phone} hint={t.phoneHint} error={message(t, problems.phone)}>
        {(field) => (
          <Input {...field} name="phone" type="tel" inputMode="tel" autoComplete="tel" value={values.phone} onChange={(e) => onChange("phone", e.target.value)} />
        )}
      </Field>
      <Field id="email" label={t.email} hint={t.emailHint}>
        {(field) => <Input {...field} type="email" value={email} readOnly className="bg-muted text-muted-foreground" />}
      </Field>
    </>
  );
}

export function HomeFields({ t, values, problems, onChange }: ProfileFormProps) {
  return (
    <>
      <Field id="state" label={t.state} error={message(t, problems.state)}>
        {(field) => (
          <Select {...field} name="state" autoComplete="address-level1" value={values.state} onChange={(e) => onChange("state", e.target.value)}>
            <option value="">{t.chooseState}</option>
            {indianStates.map((state) => <option key={state}>{state}</option>)}
          </Select>
        )}
      </Field>
      <Field id="city" label={t.city} error={message(t, problems.city)}>
        {(field) => (
          <>
            <Input {...field} name="city" list="cities" autoComplete="address-level2" value={values.city} onChange={(e) => onChange("city", e.target.value)} />
            <datalist id="cities">{citiesIn(values.state).map((city) => <option key={city} value={city} />)}</datalist>
          </>
        )}
      </Field>
      <Field id="household_name" label={t.household} hint={t.householdHint} error={message(t, problems.household_name)}>
        {(field) => <Input {...field} name="household_name" value={values.household_name} onChange={(e) => onChange("household_name", e.target.value)} />}
      </Field>
    </>
  );
}
