import { StrokeIcon, type IconProps } from "@/components/icons";

/** Icons for the admin navigation only. Shared icons live in components/icons.tsx. */

export function HomeIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
    </StrokeIcon>
  );
}

export function OrdersIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <rect x="5" y="4" width="14" height="17" rx="2" />
      <path d="M9 3h6v2H9zM9 10h6M9 14h6M9 18h3" />
    </StrokeIcon>
  );
}

export function PaymentsIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M3 10h18M7 15h3" />
    </StrokeIcon>
  );
}

export function ProductsIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <path d="M12 3 3 7.5v9L12 21l9-4.5v-9z" />
      <path d="M3 7.5 12 12l9-4.5M12 12v9" />
    </StrokeIcon>
  );
}

export function InventoryIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <rect x="3" y="4" width="18" height="5" rx="1" />
      <path d="M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9M10 13h4" />
    </StrokeIcon>
  );
}

export function CustomersIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.5a6.5 6.5 0 0 1 3.5 5.5" />
    </StrokeIcon>
  );
}

export function DeliveryIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <path d="M2 5h12v11H2zM14 9h4l3 3.5V16h-7" />
      <circle cx="6" cy="18" r="2" />
      <circle cx="17" cy="18" r="2" />
    </StrokeIcon>
  );
}

export function ReportsIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <path d="M5 20v-6M10 20V9M15 20v-4M20 20V5" />
    </StrokeIcon>
  );
}

export function MarketingIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <path d="M3 10v4a1 1 0 0 0 1 1h3l6 4V5L7 9H4a1 1 0 0 0-1 1zM17 9a4 4 0 0 1 0 6M7 15l1.5 5" />
    </StrokeIcon>
  );
}

export function SettingsIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0" />
      <circle cx="16" cy="6" r="2" />
      <circle cx="10" cy="12" r="2" />
      <circle cx="18" cy="18" r="2" />
    </StrokeIcon>
  );
}
