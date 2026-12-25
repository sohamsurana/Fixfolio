import { Skeleton } from "@/components/ui/skeleton";

export default function DashboardLoading() {
  return (
    <div role="status" aria-label="Loading" className="max-w-2xl">
      <Skeleton className="h-10 w-64" />
      <Skeleton className="mt-3 h-6 w-80 max-w-full" />
      <div className="mt-8 space-y-4">
        <Skeleton className="h-10" /><Skeleton className="h-10" /><Skeleton className="h-10" />
      </div>
    </div>
  );
}
