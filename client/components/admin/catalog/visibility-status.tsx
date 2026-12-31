import { Badge } from "@/components/ui/badge";

interface VisibilityStatusProps {
  item: { archivedAt: string | null; isVisible: boolean };
  /** A visible subcategory under a hidden parent is hidden too (ADR-017 §2.1). */
  parentHidden?: boolean;
}

/** Storefront status of a catalog item (category or brand). */
export function VisibilityStatus({ item, parentHidden = false }: VisibilityStatusProps) {
  if (item.archivedAt) return <Badge tone="warning">Archived</Badge>;
  if (!item.isVisible) return <Badge tone="neutral">Hidden</Badge>;
  if (parentHidden) return <Badge tone="neutral">Hidden by parent</Badge>;
  return <Badge tone="success">Visible</Badge>;
}
