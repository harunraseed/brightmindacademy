import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading calendar">
      <div className="space-y-2">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <div className="flex justify-between gap-3">
        <Skeleton className="h-9 w-56" />
        <Skeleton className="h-9 w-72" />
      </div>
      <Skeleton className="h-[calc(100dvh-19rem)] min-h-[480px] rounded-xl md:h-[calc(100dvh-15rem)]" />
    </div>
  );
}
