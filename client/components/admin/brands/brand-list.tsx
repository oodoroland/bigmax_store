import { EditableName } from "@/components/admin/catalog/editable-name";
import { VisibilityStatus } from "@/components/admin/catalog/visibility-status";
import { RowMenu, type RowMenuItem } from "@/components/ui/row-menu";
import { Thumbnail } from "@/components/ui/thumbnail";
import type { Brand } from "@/lib/api/brands";

const CELL = "px-4 py-3 align-middle";

export interface BrandListProps {
  brands: readonly Brand[];
  /** Opens the editor from a brand's name; absent when editing isn't allowed. */
  onEdit?: (brand: Brand) => void;
  /** Row actions (edit, archive, restore, delete); absent without catalog.write. */
  menuFor?: (brand: Brand) => RowMenuItem[];
}

/** Tablet and desktop. Products and sales columns arrive with products (1.5) and orders (phase 3). */
export function BrandTable({ brands, onEdit, menuFor }: BrandListProps) {
  return (
    <div className="overflow-hidden rounded-xl border border-line bg-surface">
      <table className="w-full table-fixed text-left">
        <thead className="border-b border-line bg-canvas text-label text-ink-muted">
          <tr>
            <th scope="col" className={`${CELL} lg:w-2/5`}>
              Brand
            </th>
            <th scope="col" className={CELL}>
              Slug
            </th>
            <th scope="col" className={`${CELL} w-36`}>
              Status
            </th>
            {menuFor ? (
              <th scope="col" className="w-16">
                <span className="sr-only">Actions</span>
              </th>
            ) : null}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {brands.map((brand) => (
            <tr key={brand.id}>
              <td className={CELL}>
                <div className="flex items-center gap-3">
                  <Thumbnail className="size-10" />
                  <div className="min-w-0">
                    <EditableName item={brand} onEdit={onEdit} className="truncate text-body-sm font-semibold text-ink" />
                  </div>
                </div>
              </td>
              <td className={`${CELL} truncate text-body-sm text-ink-muted`}>{brand.slug}</td>
              <td className={CELL}>
                <VisibilityStatus item={brand} />
              </td>
              {menuFor ? (
                <td className="py-1 pr-2 text-right">
                  <RowMenu label={`Actions for ${brand.name}`} items={menuFor(brand)} />
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Phones: one card per brand. */
export function BrandCards({ brands, onEdit, menuFor }: BrandListProps) {
  return (
    <ul className="space-y-3">
      {brands.map((brand) => (
        <li key={brand.id} className="flex items-start gap-3 rounded-xl border border-line bg-surface p-4">
          <Thumbnail className="size-11" />
          <div className="min-w-0 flex-1">
            <EditableName item={brand} onEdit={onEdit} className="text-body-sm font-semibold break-words text-ink" />
            <p className="mt-0.5 truncate text-small text-ink-muted">{brand.slug}</p>
            <div className="mt-2">
              <VisibilityStatus item={brand} />
            </div>
          </div>
          {menuFor ? (
            <div className="-mt-1 -mr-2">
              <RowMenu label={`Actions for ${brand.name}`} items={menuFor(brand)} />
            </div>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
