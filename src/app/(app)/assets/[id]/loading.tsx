import { Skeleton } from "@/components/ui/skeleton";
import { getMessages } from "@/i18n";

export default function AssetLoading() {
  return (
    <div role="status" aria-label={getMessages().app.common.loading}>
      <div className="flex gap-5">
        <Skeleton className="size-24 rounded-xl sm:size-28" />
        <div className="flex-1 self-center"><Skeleton className="h-8 w-56 max-w-full" /><Skeleton className="mt-3 h-5 w-40" /></div>
      </div>
      <Skeleton className="mt-6 h-11" />
      <div className="mt-6 space-y-3">{Array.from({ length: 6 }, (_, index) => <Skeleton key={index} className="h-10 max-w-xl" />)}</div>
    </div>
  );
}
