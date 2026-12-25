import { Skeleton } from "@/components/ui/skeleton";
import { getMessages } from "@/i18n";

export function ListSkeleton() {
  return (
    <div role="status" aria-label={getMessages().app.common.loading}>
      <Skeleton className="h-9 w-48" />
      <Skeleton className="mt-3 h-5 w-72 max-w-full" />
      <div className="mt-8 space-y-px">{Array.from({ length: 6 }, (_, index) => <Skeleton key={index} className="h-16 max-w-3xl rounded-none first:rounded-t-md last:rounded-b-md" />)}</div>
    </div>
  );
}
