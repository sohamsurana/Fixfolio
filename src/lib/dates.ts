/** Works on plain dates written as YYYY-MM-DD, so no time zone can shift them. */
const DAY = 86_400_000;

const asUtc = (date: string) => Date.parse(`${date}T00:00:00Z`);

/** The date it is now in India, as YYYY-MM-DD, wherever the server runs. */
export function todayInIndia(now: Date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** Whole days from one date to another. Negative when `to` is earlier. */
export function daysBetween(from: string, to: string) {
  return Math.round((asUtc(to) - asUtc(from)) / DAY);
}

export function addDays(date: string, days: number) {
  return new Date(asUtc(date) + days * DAY).toISOString().slice(0, 10);
}

/** True only for a real calendar date, so 2026-02-30 is refused. */
export function isPlainDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = asUtc(value);
  return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === value;
}

/** The last `count` months up to and including the one `date` is in, oldest first, as YYYY-MM. */
export function lastMonths(date: string, count: number) {
  const [year, month] = date.split("-").map(Number);
  return Array.from({ length: count }, (_, index) =>
    new Date(Date.UTC(year, month - count + index, 1)).toISOString().slice(0, 7),
  );
}

/** Full months from one date to a later one, for showing how old something is. */
export function monthsBetween(from: string, to: string) {
  const [fromYear, fromMonth, fromDay] = from.split("-").map(Number);
  const [toYear, toMonth, toDay] = to.split("-").map(Number);
  return (toYear - fromYear) * 12 + (toMonth - fromMonth) - (toDay < fromDay ? 1 : 0);
}
