import Link, { type LinkProps } from "next/link";
import type { ReactNode } from "react";

interface TextLinkProps<Route extends string> extends LinkProps<Route> {
  children: ReactNode;
  className?: string;
}

/** Inline/standalone text link. 44px tall hit area without changing the visual text size. */
export function TextLink<Route extends string>({ className, children, ...props }: TextLinkProps<Route>) {
  return (
    <Link
      {...props}
      className={
        "inline-flex min-h-11 items-center gap-2 rounded-sm font-medium text-orange-text underline " +
        `underline-offset-4 hover:text-navy ${className ?? ""}`
      }
    >
      {children}
    </Link>
  );
}
