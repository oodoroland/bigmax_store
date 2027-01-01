import { ChevronRightIcon } from "@/components/icons";
import { RowMenu } from "@/components/ui/row-menu";
import { Thumbnail } from "@/components/ui/thumbnail";
import { EditableName } from "@/components/admin/catalog/editable-name";
import { VisibilityStatus } from "@/components/admin/catalog/visibility-status";
import { categoryMeta } from "@/components/admin/categories/category-meta";
import type { CategoryListProps } from "@/components/admin/categories/category-list-props";

/** Phones: one card per top-level category, its subcategories listed inside when expanded. */
export function CategoryCards({ nodes, isExpanded, onToggle, showChildCount, onEdit, menuFor }: CategoryListProps) {
  return (
    <ul className="space-y-3">
      {nodes.map(({ category, children, parentName }) => {
        const expanded = isExpanded(category.id);
        const meta = categoryMeta(showChildCount ? category.childCount : 0, parentName);
        return (
          <li key={category.id} className="rounded-xl border border-line bg-surface">
            <div className="flex items-start gap-3 p-4">
              <Thumbnail className="size-11" />
              <div className="min-w-0 flex-1">
                <EditableName item={category} onEdit={onEdit} className="text-body-sm font-semibold break-words text-ink" />
                <p className="mt-0.5 truncate text-small text-ink-muted">{category.slug}</p>
                {meta ? <p className="text-small text-ink-muted">{meta}</p> : null}
                <div className="mt-2">
                  <VisibilityStatus item={category} />
                </div>
              </div>
              <div className="-mt-1 -mr-2 flex">
                {children.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => onToggle(category.id)}
                    aria-expanded={expanded}
                    aria-label={`${expanded ? "Hide" : "Show"} subcategories of ${category.name}`}
                    className="flex size-11 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-canvas hover:text-ink"
                  >
                    <ChevronRightIcon className={`size-5 transition-transform ${expanded ? "rotate-90" : ""}`} />
                  </button>
                ) : null}
                {menuFor ? <RowMenu label={`Actions for ${category.name}`} items={menuFor(category)} /> : null}
              </div>
            </div>

            {expanded && children.length > 0 ? (
              <ul className="divide-y divide-line border-t border-line">
                {children.map((child) => (
                  <li key={child.id} className="flex items-center gap-3 py-3 pr-4 pl-8">
                    <Thumbnail className="size-10" />
                    <div className="min-w-0 flex-1">
                      <EditableName item={child} onEdit={onEdit} className="text-body-sm font-medium break-words text-ink" />
                      <p className="truncate text-small text-ink-muted">{child.slug}</p>
                    </div>
                    <VisibilityStatus item={child} parentHidden={!category.isVisible} />
                    {menuFor ? (
                      <div className="-my-2 -mr-2">
                        <RowMenu label={`Actions for ${child.name}`} items={menuFor(child)} />
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
