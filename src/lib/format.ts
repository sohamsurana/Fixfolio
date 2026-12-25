const TIME_ZONE = "Asia/Kolkata";

const rupees = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
});

/** ₹1,24,990 */
export function formatINR(amount: number) {
  return rupees.format(amount);
}

/**
 * DD/MM/YYYY. A plain date such as "2026-12-25" is shown as written, and a
 * moment in time is shown as the date it falls on in India.
 */
export function formatDate(value: string | Date) {
  if (typeof value === "string") {
    const plain = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (plain) return `${plain[3]}/${plain[2]}/${plain[1]}`;
  }
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).formatToParts(new Date(value));
  const part = (type: string) => parts.find((p) => p.type === type)?.value;
  return `${part("day")}/${part("month")}/${part("year")}`;
}
