import type { ButtonHTMLAttributes, ReactNode } from "react";

type ButtonVariant = "primary" | "secondary" | "danger";
type ButtonSize = "md" | "lg";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  // Orange is reserved for the main commercial/primary action (design guide). Navy text: 5.9:1.
  primary: "bg-orange text-navy hover:bg-orange-hover active:bg-orange-hover",
  secondary: "border border-line-strong bg-surface text-ink hover:bg-canvas active:bg-canvas",
  // Confirms a permanent, destructive action (delete). White on danger: 4.6:1.
  danger: "bg-danger text-white hover:bg-danger/90 active:bg-danger/90",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  md: "min-h-11 px-4 text-control",
  // Full-width form submits (sign in, save).
  lg: "min-h-12 px-6 text-body font-semibold",
};

/** Button styling, also for links that look like buttons: `<Link className={buttonClassName()}>`. */
export function buttonClassName({ variant = "primary", size = "md" }: { variant?: ButtonVariant; size?: ButtonSize } = {}) {
  return (
    "inline-flex items-center justify-center gap-2 rounded-lg transition-colors " +
    "aria-disabled:cursor-wait aria-disabled:opacity-80 " +
    `${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]}`
  );
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  pending?: boolean;
  pendingLabel?: string;
  children: ReactNode;
}

/**
 * While pending the button stays focusable but inert (aria-disabled), so focus is not lost
 * and double submits are blocked.
 */
export function Button({ variant, size, pending = false, pendingLabel, children, className, onClick, ...props }: ButtonProps) {
  return (
    <button
      type="button"
      {...props}
      aria-disabled={pending || undefined}
      onClick={(event) => {
        if (pending) {
          event.preventDefault();
          return;
        }
        onClick?.(event);
      }}
      className={`${buttonClassName({ variant, size })} ${className ?? ""}`}
    >
      {pending ? (
        <>
          <span aria-hidden="true" className="size-4 animate-spin rounded-full border-2 border-current/25 border-t-current" />
          <span>{pendingLabel ?? "Please wait…"}</span>
        </>
      ) : (
        children
      )}
    </button>
  );
}
