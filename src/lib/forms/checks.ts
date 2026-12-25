import { parseRupees } from "@/lib/assets/validation";
import { isPlainDate } from "@/lib/dates";

/** Problems that any form for a household's records can report. */
export type FieldProblem =
  | "required" | "too_long" | "date_invalid" | "date_in_future" | "price_invalid" | "ends_before_start"
  | "choice_invalid" | "phone_invalid" | "mobile_invalid" | "email_invalid" | "next_before_service" | "repeat_invalid" | "quantity_invalid" | "nothing_entered";
export type Problems<Field extends string> = Partial<Record<Field, FieldProblem>>;

/** Reads trimmed text fields one at a time and remembers what is wrong with each. */
export function fieldChecker<Field extends string>(input: Record<Field, string>) {
  const problems: Problems<Field> = {};
  const report = (field: Field, problem: FieldProblem) => { problems[field] ??= problem; };
  return {
    problems,
    report,
    hasProblems: () => Object.keys(problems).length > 0,
    text(field: Field, limit: number) {
      const value = input[field].trim();
      if (value.length > limit) report(field, "too_long");
      return value || null;
    },
    date(field: Field) {
      const value = input[field].trim();
      if (!value) return null;
      // Catches a mistyped year such as 0204 or 20245.
      if (isPlainDate(value) && value >= "1950-01-01" && value <= "2100-12-31") return value;
      report(field, "date_invalid");
      return null;
    },
    rupees(field: Field) {
      const value = input[field].trim();
      if (!value) return null;
      const amount = parseRupees(value);
      if (amount === null) report(field, "price_invalid");
      return amount;
    },
    choice<Choice extends string>(field: Field, choices: readonly Choice[]) {
      const found = choices.find((choice) => choice === input[field]);
      if (!found) report(field, "choice_invalid");
      return found ?? null;
    },
  };
}

/** Arguments come from the browser, so nothing about their shape can be assumed. */
export function readFields<Field extends string>(raw: unknown, fields: readonly Field[]): Record<Field, string> {
  const source = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
  return Object.fromEntries(
    fields.map((field) => [field, typeof source[field] === "string" ? source[field] : ""]),
  ) as Record<Field, string>;
}
