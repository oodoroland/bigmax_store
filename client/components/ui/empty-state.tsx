import type { ReactNode } from "react";

/** Shown where a list would be when it has nothing to show (no data yet, or no search matches). */
export function EmptyState({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-line-strong/60 bg-surface px-6 py-12 text-center">
      <p className="text-h3 text-ink">{title}</p>
      {description ? <p className="mx-auto mt-1 max-w-prose text-body-sm text-ink-muted">{description}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
