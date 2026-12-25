import { isUuid } from "@/lib/assets/validation";
import { fieldChecker, type Problems } from "@/lib/forms/checks";
import { repeatUnits, type RepeatUnit } from "./schedule";

export const reminderFields = ["asset_id", "title", "due_date", "repeat_every", "repeat_unit", "estimated_cost"] as const;
export type ReminderField = (typeof reminderFields)[number];
export type ReminderInput = Record<ReminderField, string>;
export type ReminderProblems = Problems<ReminderField>;
export type ReminderValues = {
  title: string; due_date: string; repeat_every: number | null; repeat_unit: RepeatUnit | null; estimated_cost: number | null;
};

export function checkReminder(input: ReminderInput):
  | { ok: true; assetId: string; reminder: ReminderValues }
  | { ok: false; problems: ReminderProblems } {
  const check = fieldChecker(input);
  if (!isUuid(input.asset_id)) check.report("asset_id", "required");
  const title = check.text("title", 160);
  if (!title) check.report("title", "required");
  // A date in the past is fine: people add what is already overdue.
  const dueDate = check.date("due_date");
  if (!dueDate) check.report("due_date", "required");
  let every: number | null = null;
  let unit: RepeatUnit | null = null;
  if (input.repeat_unit) {
    unit = check.choice("repeat_unit", repeatUnits);
    every = /^\d{1,3}$/.test(input.repeat_every.trim()) ? Number(input.repeat_every) : 0;
    if (every < 1 || every > 365) check.report("repeat_every", "repeat_invalid");
  }
  const cost = check.rupees("estimated_cost");
  if (check.hasProblems() || !title || !dueDate) return { ok: false, problems: check.problems };
  return { ok: true, assetId: input.asset_id, reminder: { title, due_date: dueDate, repeat_every: every, repeat_unit: unit, estimated_cost: cost } };
}
