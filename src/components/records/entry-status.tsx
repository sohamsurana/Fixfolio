import { BadgeCheck } from "lucide-react";
import type { Messages } from "@/i18n";

/** Says who stands behind a service record, so typed-in notes never look like confirmed ones. */
export function EntryStatus({ status, labels }: { status: string; labels: Messages["app"]["service"]["statuses"] }) {
  const label = labels[status as keyof typeof labels] ?? labels.not_required;
  if (status === "approved") {
    return <span className="mt-0.5 flex items-center gap-1 text-sm text-success-foreground"><BadgeCheck className="size-3.5 shrink-0" aria-hidden />{label}</span>;
  }
  return <span className="mt-0.5 block text-sm text-muted-foreground">{label}</span>;
}
