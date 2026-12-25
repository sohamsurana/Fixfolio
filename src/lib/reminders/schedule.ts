import { addDays, daysBetween } from "@/lib/dates";

export const repeatUnits = ["day", "week", "month", "year"] as const;
export type RepeatUnit = (typeof repeatUnits)[number];

/** The choices for how long before a date to send an alert. */
export const alertChoices = [30, 14, 7, 1, 0] as const;
export const defaultAlerts = [30, 7, 0];

/** Keeps only the offered choices, once each, furthest first. */
export function readAlerts(raw: unknown): number[] {
  return Array.isArray(raw) ? alertChoices.filter((days) => raw.includes(days)) : [];
}

/** Adds months the way people do: a month after 31 January is the last day of February. */
function addMonths(date: string, months: number) {
  const [year, month, day] = date.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, month + months, 0)).getUTCDate();
  return new Date(Date.UTC(year, month - 1 + months, Math.min(day, lastDay))).toISOString().slice(0, 10);
}

export function addInterval(date: string, every: number, unit: RepeatUnit) {
  if (unit === "day") return addDays(date, every);
  if (unit === "week") return addDays(date, every * 7);
  return addMonths(date, unit === "month" ? every : every * 12);
}

export type Schedule = { due_date: string; repeat_every: number | null; repeat_unit: string | null };
export type Progress = { due_date: string; completed_at: string | null; last_done_on: string | null };

/**
 * What a reminder becomes once the work is done. A repeating one counts from
 * the day it was done, because a filter changed two weeks late lasts just as
 * long. One that doesn't repeat is finished.
 */
export function afterDone(reminder: Schedule, doneOn: string, now: Date = new Date()): Progress {
  if (!reminder.repeat_every || !reminder.repeat_unit) {
    return { due_date: reminder.due_date, completed_at: now.toISOString(), last_done_on: doneOn };
  }
  const due = addInterval(doneOn, reminder.repeat_every, reminder.repeat_unit as RepeatUnit);
  return { due_date: due, completed_at: null, last_done_on: doneOn };
}

export type ReminderState = "overdue" | "soon" | "later" | "done";
/** How close a due date has to be to stand out. */
export const DUE_SOON_DAYS = 30;

export function reminderState(reminder: { due_date: string; completed_at: string | null }, today: string): ReminderState {
  if (reminder.completed_at) return "done";
  const days = daysBetween(today, reminder.due_date);
  return days < 0 ? "overdue" : days <= DUE_SOON_DAYS ? "soon" : "later";
}
