interface EditableNameProps<T extends { name: string }> {
  item: T;
  /** Absent when the item can't be edited (archived view, or no catalog.write). */
  onEdit?: (item: T) => void;
  className: string;
}

/** A catalog item's name; a button that opens the editor when editing is allowed. */
export function EditableName<T extends { name: string }>({ item, onEdit, className }: EditableNameProps<T>) {
  if (!onEdit) return <p className={className}>{item.name}</p>;
  return (
    <button
      type="button"
      onClick={() => onEdit(item)}
      aria-label={`Edit ${item.name}`}
      // Padding grows the touch target to 44px; the negative margin keeps the row height.
      className={`${className} -my-3 block max-w-full py-3 text-left hover:text-navy hover:underline`}
    >
      {item.name}
    </button>
  );
}
