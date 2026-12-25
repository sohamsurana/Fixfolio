import { Skeleton } from "@/components/ui/skeleton";
import { getMessages } from "@/i18n";

export function FormSkeleton() {
  return (
    <div role="status" aria-label={getMessages().app.common.loading} className="max-w-3xl">
      <Skeleton className="h-9 w-48" />
      <Skeleton className="mt-8 h-6 w-28" />
      <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
        {Array.from({ length: 12 }, (_, index) => <Skeleton key={index} className="h-20 rounded-lg" />)}
      </div>
      <Skeleton className="mt-5 h-11" />
      <div className="mt-5 grid gap-5 sm:grid-cols-2"><Skeleton className="h-11" /><Skeleton className="h-11" /></div>
    </div>
  );
}
