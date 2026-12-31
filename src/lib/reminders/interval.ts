import { addInterval, type RepeatUnit } from "./schedule";

/** How often something is serviced, and when that was last done if the person knows. */
export type ServiceInterval = { every: number; unit: RepeatUnit; last: string | null };

type SavedInterval = {
  repeat_every: number | null; repeat_unit: string | null; last_done_on: string | null; due_date: string; completed_at: string | null;
};

/** The one-tap choices on the form. */
export const intervalPresets = [{ every: 3, unit: "month" }, { every: 6, unit: "month" }, { every: 1, unit: "year" }] as const;

/**
 * When the next service is due. Counting from the last service can give a date
 * that has passed, which is true: it is overdue. With only a purchase date
 * nobody said that a service was missed, so the first turn still ahead is used.
 */
export function nextServiceDate({ every, unit, last }: ServiceInterval, purchaseDate: string | null, today: string) {
  if (last) return addInterval(last, every, unit);
  const start = purchaseDate ?? today;
  let turn = 1;
  while (addInterval(start, every * turn, unit) <= today) turn += 1;
  return addInterval(start, every * turn, unit);
}

/**
 * The date to save. If nothing it depends on has changed, the saved date stays,
 * because the person or a technician may have set another one since.
 */
export function serviceDueDate(
  interval: ServiceInterval, purchaseDate: string | null, today: string,
  saved?: SavedInterval & { purchaseDate: string | null },
) {
  const same = saved && !saved.completed_at
    && saved.repeat_every === interval.every && saved.repeat_unit === interval.unit && saved.last_done_on === interval.last
    && (interval.last !== null || saved.purchaseDate === purchaseDate);
  return same ? saved.due_date : nextServiceDate(interval, purchaseDate, today);
}

/** A week's notice and the day itself, or less when the services are close together. */
export function intervalAlerts({ every, unit }: Pick<ServiceInterval, "every" | "unit">) {
  const days = every * { day: 1, week: 7, month: 30, year: 365 }[unit];
  return days >= 28 ? [7, 0] : days >= 3 ? [1, 0] : [0];
}

type OpenReminder = { id: string; is_service_interval: boolean; last_done_on: string | null };

/** The interval that this work restarts, unless it is older than what is already counted. */
export function intervalSettledBy<Reminder extends OpenReminder>(reminders: Reminder[], work: { service_type: string; service_date: string }) {
  if (work.service_type !== "routine_maintenance") return undefined;
  return reminders.find((reminder) => reminder.is_service_interval && work.service_date >= (reminder.last_done_on ?? ""));
}
