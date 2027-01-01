import type { Route } from "next";
import type { ComponentType } from "react";
import type { IconProps } from "@/components/icons";
import {
  CustomersIcon,
  DeliveryIcon,
  HomeIcon,
  InventoryIcon,
  MarketingIcon,
  OrdersIcon,
  PaymentsIcon,
  ProductsIcon,
  ReportsIcon,
  SettingsIcon,
} from "@/components/admin/shell/nav-icons";

export interface NavLink {
  label: string;
  /** Absent until the section is built: shown as "Soon" and not clickable. */
  href?: Route;
  /** Shown if the user has any of these permissions; absent = every signed-in staff member. */
  anyOf?: readonly string[];
}

export interface NavItem extends NavLink {
  icon: ComponentType<IconProps>;
  /** A section with pages of its own: rendered as an expandable group instead of a link. */
  children?: readonly NavLink[];
}

/**
 * Admin sections, in mockup order. Visibility only: the API checks permissions on every request.
 * Permission lists for unbuilt sections are provisional and get confirmed when each is built.
 */
export const NAV_ITEMS: readonly NavItem[] = [
  { label: "Dashboard", icon: HomeIcon, href: "/admin" },
  { label: "Orders", icon: OrdersIcon, anyOf: ["orders.create_manual", "payments.verify", "fulfillment.execute"] },
  { label: "Payments", icon: PaymentsIcon, anyOf: ["payments.verify"] },
  {
    label: "Products",
    icon: ProductsIcon,
    anyOf: ["catalog.read"],
    children: [
      { label: "All Products" },
      { label: "Categories", href: "/admin/catalog/categories" },
      { label: "Brands", href: "/admin/catalog/brands" },
      { label: "Attributes" },
    ],
  },
  { label: "Inventory", icon: InventoryIcon, anyOf: ["inventory.adjust"] },
  { label: "Customers", icon: CustomersIcon, anyOf: ["orders.create_manual", "payments.verify", "fulfillment.execute"] },
  { label: "Delivery & Pickup", icon: DeliveryIcon, anyOf: ["fulfillment.execute"] },
  { label: "Reports", icon: ReportsIcon, anyOf: ["reports.financial"] },
  { label: "Marketing", icon: MarketingIcon, anyOf: ["settings.manage"] },
  { label: "Settings", icon: SettingsIcon, anyOf: ["settings.manage", "staff.manage"] },
];

function allowed(link: NavLink, permissions: readonly string[]): boolean {
  return !link.anyOf || link.anyOf.some((permission) => permissions.includes(permission));
}

export function visibleNavItems(permissions: readonly string[]): NavItem[] {
  return NAV_ITEMS.filter((item) => allowed(item, permissions)).map((item) =>
    item.children ? { ...item, children: item.children.filter((child) => allowed(child, permissions)) } : item,
  );
}

/** Dashboard matches exactly; sections also match their sub-pages. */
export function isActive(pathname: string, href: string): boolean {
  return href === "/admin" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
}
