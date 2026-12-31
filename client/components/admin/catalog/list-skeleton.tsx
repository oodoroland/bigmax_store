import { Skeleton } from "@/components/ui/skeleton";

const ROWS = 6;

/** Placeholder sized like catalog list rows (tablet/desktop) and cards (phone). */
export function ListSkeleton({ label }: { label: string }) {
  return (
    <div role="status" className="animate-reveal">
      <span className="sr-only">{label}</span>

      <div className="hidden overflow-hidden rounded-xl border border-line bg-surface md:block">
        <div className="h-11 border-b border-line bg-canvas" />
        {Array.from({ length: ROWS }, (_, index) => (
          <div key={index} className="flex h-17 items-center gap-4 border-b border-line px-4 last:border-b-0">
            <Skeleton className="ml-11 h-4 w-1/3" />
            <Skeleton className="h-4 w-1/5" />
            <Skeleton className="ml-auto h-5 w-20 rounded-full" />
          </div>
        ))}
      </div>

      <div className="space-y-3 md:hidden">
        {Array.from({ length: ROWS }, (_, index) => (
          <div key={index} className="space-y-2 rounded-xl border border-line bg-surface p-4">
            <Skeleton className="h-4 w-2/5" />
            <Skeleton className="h-3 w-1/4" />
            <Skeleton className="h-5 w-20 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
