import type { Metadata } from "next";

export const metadata: Metadata = { title: "Dashboard" };

/**
 * AdminShell shows page content only after the browser confirms the staff session, so this page is
 * never in the server render and instant-navigation validation can't check it. Every page under
 * (shell) needs this export (a layout-level one doesn't cover child pages).
 */
export const instant = false;

/**
 * Dashboard header from the mockup. Figures, charts and order lists are added with the increments
 * that produce their data (orders, payments, inventory, reports); nothing here is placeholder data.
 */
export default function DashboardPage() {
  return (
    <>
      <h1 className="text-h1 text-ink">Dashboard</h1>
      <p className="mt-1 text-body-sm text-ink-muted">Manage orders, payments, products, and your store operations.</p>

      <section aria-labelledby="dashboard-empty-title" className="mt-6 rounded-xl border border-line bg-surface p-6">
        <h2 id="dashboard-empty-title" className="text-h3 text-ink">
          Store activity will appear here
        </h2>
        <p className="mt-1 max-w-prose text-body-sm text-ink-muted">
          Sales, orders, payments and stock figures show up on this page as each part of the system goes live.
        </p>
      </section>
    </>
  );
}
