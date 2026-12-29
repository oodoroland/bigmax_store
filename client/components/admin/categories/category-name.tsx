import type { Category } from "@/lib/api/categories";

interface CategoryNameProps {
  category: Category;
  /** Absent when the category can't be edited (archived view, or no catalog.write). */
  onEdit?: (category: Category) => void;
  className: string;
}

/** A category's name; a button that opens the editor when editing is allowed. */
export function CategoryName({ category, onEdit, className }: CategoryNameProps) {
  if (!onEdit) return <p className={className}>{category.name}</p>;
  return (
    <button
      type="button"
      onClick={() => onEdit(category)}
      aria-label={`Edit ${category.name}`}
      // Padding grows the touch target to 44px; the negative margin keeps the row height.
      className={`${className} -my-3 block max-w-full py-3 text-left hover:text-navy hover:underline`}
    >
      {category.name}
    </button>
  );
}
