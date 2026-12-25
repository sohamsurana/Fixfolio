import { Skeleton } from "@/components/ui/skeleton";
import { getMessages } from "@/i18n";

export default function DashboardLoading() {
  return (
    <div role="status" aria-label={getMessages().app.common.loading}>
      <Skeleton className="h-9 w-64 max-w-full" />
      <Skeleton className="my-6 h-24 rounded-xl" />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="grid content-start gap-3 sm:grid-cols-2">
          {Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className="h-[6.875rem] rounded-xl" />)}
          <Skeleton className="h-64 rounded-xl sm:col-span-2" />
        </div>
        <div className="space-y-5"><Skeleton className="h-52 rounded-xl" /><Skeleton className="h-52 rounded-xl" /></div>
      </div>
    </div>
  );
}
