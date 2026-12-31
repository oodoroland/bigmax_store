import { ChevronRightIcon } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { RowMenu } from "@/components/ui/row-menu";
import { Thumbnail } from "@/components/ui/thumbnail";
import { EditableName } from "@/components/admin/catalog/editable-name";
import { VisibilityStatus } from "@/components/admin/catalog/visibility-status";
import { categoryMeta } from "@/components/admin/categories/category-meta";
import type { CategoryListProps } from "@/components/admin/categories/category-list-props";

const CELL = "px-4 py-3 align-middle";
// Tablet widths have no room for the slug next to Type; it is in the editor and on phone cards.
const SLUG_CELL = `${CELL} hidden truncate text-body-sm text-ink-muted xl:table-cell`;

function CategoryType({ isSubcategory }: { isSubcategory: boolean }) {
  return (
    <Badge tone={isSubcategory ? "info" : "accent"} dot={false}>
      {isSubcategory ? "Subcategory" : "Parent"}
    </Badge>
  );
}

/** Tablet and desktop: the tree as a table, subcategory rows indented under their parent. */
export function CategoryTable({ nodes, isExpanded, onToggle, showChildCount, onEdit, menuFor }: CategoryListProps) {
  return (
    <div className="overflow-hidden rounded-xl border border-line bg-surface">
      <table className="w-full table-fixed text-left">
        <thead className="border-b border-line bg-canvas text-label text-ink-muted">
          <tr>
            <th scope="col" className={`${CELL} xl:w-2/5`}>
              Category
            </th>
            <th scope="col" className={`${CELL} w-32`}>
              Type
            </th>
            <th scope="col" className={`${CELL} hidden xl:table-cell`}>
              Slug
            </th>
            <th scope="col" className={`${CELL} w-40`}>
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
          {nodes.map(({ category, children, parentName }) => {
            const expanded = isExpanded(category.id);
            const meta = categoryMeta(showChildCount ? category.childCount : 0, parentName);
            return [
              <tr key={category.id}>
                <td className={CELL}>
                  <div className="flex items-center gap-2">
                    {children.length > 0 ? (
                      <button
                        type="button"
                        onClick={() => onToggle(category.id)}
                        aria-expanded={expanded}
                        aria-label={`${expanded ? "Hide" : "Show"} subcategories of ${category.name}`}
                        className="-my-2 -ml-2 flex size-11 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-canvas hover:text-ink"
                      >
                        <ChevronRightIcon className={`size-5 transition-transform ${expanded ? "rotate-90" : ""}`} />
                      </button>
                    ) : (
                      <span aria-hidden="true" className="-ml-2 size-11 shrink-0" />
                    )}
                    <Thumbnail className="size-10" />
                    <div className="min-w-0">
                      <EditableName item={category} onEdit={onEdit} className="truncate text-body-sm font-semibold text-ink" />
                      {meta ? <p className="truncate text-small text-ink-muted">{meta}</p> : null}
                    </div>
                  </div>
                </td>
                <td className={CELL}>
                  {/* An archived subcategory listed on its own (its parent is active) is still a subcategory. */}
                  <CategoryType isSubcategory={parentName !== null} />
                </td>
                <td className={SLUG_CELL}>{category.slug}</td>
                <td className={CELL}>
                  <VisibilityStatus item={category} />
                </td>
                {menuFor ? (
                  <td className="py-1 pr-2 text-right">
                    <RowMenu label={`Actions for ${category.name}`} items={menuFor(category)} />
                  </td>
                ) : null}
              </tr>,
              ...(expanded
                ? children.map((child) => (
                    <tr key={child.id} className="bg-canvas/50">
                      <td className={`${CELL} pl-17`}>
                        <div className="flex items-center gap-2">
                          <Thumbnail className="size-10" />
                          <div className="min-w-0">
                            <EditableName item={child} onEdit={onEdit} className="truncate text-body-sm font-medium text-ink" />
                          </div>
                        </div>
                      </td>
                      <td className={CELL}>
                        <CategoryType isSubcategory />
                      </td>
                      <td className={SLUG_CELL}>{child.slug}</td>
                      <td className={CELL}>
                        <VisibilityStatus item={child} parentHidden={!category.isVisible} />
                      </td>
                      {menuFor ? (
                        <td className="py-1 pr-2 text-right">
                          <RowMenu label={`Actions for ${child.name}`} items={menuFor(child)} />
                        </td>
                      ) : null}
                    </tr>
                  ))
                : []),
            ];
          })}
        </tbody>
      </table>
    </div>
  );
}
