/**
 * Placeholder block for content whose layout is known (cards, table rows, text lines). Size it like
 * the real content so nothing shifts when data arrives. Decorative: wrap a group of skeletons in one
 * element with role="status" and a visually hidden label. `animate-reveal` on that wrapper keeps the
 * group hidden for the first 300ms, so fast loads show nothing:
 *
 *   <div role="status" className="animate-reveal">
 *     <span className="sr-only">Loading orders…</span>
 *     <Skeleton className="h-5 w-40" />
 *   </div>
 *
 * Pulses, except with reduced motion. Use BrandLoader only for the full-page app start.
 */
export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden="true" className={`animate-pulse rounded-lg bg-line motion-reduce:animate-none ${className}`} />;
}
