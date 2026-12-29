import type { ReactNode } from "react";

export type BadgeTone = "success" | "neutral" | "warning" | "info" | "accent";

const TONE_CLASSES: Record<BadgeTone, string> = {
  success: "bg-success/10 text-success",
  neutral: "bg-canvas text-ink-muted ring-1 ring-line ring-inset",
  warning: "bg-warning/10 text-warning",
  info: "bg-info/10 text-info",
  accent: "bg-orange/10 text-orange-text",
};

const DOT_CLASSES: Record<BadgeTone, string> = {
  success: "bg-success",
  neutral: "bg-line-strong",
  warning: "bg-warning",
  info: "bg-info",
  accent: "bg-orange",
};

/**
 * Short label: a status (Visible, Hidden, Archived; with a dot) or a kind (Parent; `dot={false}`).
 * The text carries the meaning; color and the dot only reinforce it (design guide).
 */
export function Badge({ tone, dot = true, children }: { tone: BadgeTone; dot?: boolean; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-small font-medium whitespace-nowrap ${TONE_CLASSES[tone]}`}>
      {dot ? <span aria-hidden="true" className={`size-1.5 rounded-full ${DOT_CLASSES[tone]}`} /> : null}
      {children}
    </span>
  );
}
