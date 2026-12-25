import { Skeleton } from "@/components/ui/skeleton";
import { getMessages } from "@/i18n";

export default function AssetsLoading() {
  return (
    <div role="status" aria-label={getMessages().app.common.loading}>
      <Skeleton className="h-9 w-32" />
      <Skeleton className="mt-6 h-11" />
      <Skeleton className="my-4 h-5 w-28" />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => <Skeleton key={index} className="h-[6.875rem] rounded-xl" />)}
      </div>
    </div>
  );
}
