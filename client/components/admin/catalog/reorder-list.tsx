import { closestCenter, DndContext, PointerSensor, useSensor, useSensors } from "@dnd-kit/core";
import type { DragEndEvent, Modifier } from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { ChevronDownIcon, GripIcon } from "@/components/icons";
import { Badge } from "@/components/ui/badge";

/** What a reorderable row needs (categories, brands). */
export interface ReorderItem {
  id: string;
  name: string;
  isVisible: boolean;
}

const MOVE_BUTTON =
  "flex size-11 shrink-0 items-center justify-center rounded-lg border border-line text-ink hover:bg-canvas " +
  "disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent";

/** Rows only move up and down; sideways drift while dragging is ignored. */
const verticalOnly: Modifier = ({ transform }) => ({ ...transform, x: 0 });

/**
 * The library's own screen-reader messages name rows by id. The handle is pointer-only (the
 * up/down buttons are the keyboard path), and the list announces each finished move itself.
 */
const SILENT = {
  announcements: { onDragStart: () => undefined, onDragOver: () => undefined, onDragEnd: () => undefined, onDragCancel: () => undefined },
  screenReaderInstructions: { draggable: "" },
};

interface ReorderListProps {
  /** Unique per page: dnd-kit uses it for its accessibility element ids. */
  id: string;
  rows: readonly ReorderItem[];
  onMove: (index: number, delta: -1 | 1) => void;
  onPlace: (from: number, to: number) => void;
  disabled: boolean;
}

/** One list in its pending order: drag by the handle, or use the move up / move down buttons. */
export function ReorderList({ id, rows, onMove, onPlace, disabled }: ReorderListProps) {
  // A few pixels of travel before a drag starts, so a tap on the handle is not a drag.
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));
  const ids = rows.map((row) => row.id);

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    onPlace(ids.indexOf(String(active.id)), ids.indexOf(String(over.id)));
  };

  return (
    <DndContext
      id={id}
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={[verticalOnly]}
      accessibility={SILENT}
      onDragEnd={onDragEnd}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy} disabled={disabled}>
        <ol className="divide-y divide-line">
          {rows.map((item, index) => (
            <ReorderRow key={item.id} item={item} index={index} count={rows.length} onMove={onMove} disabled={disabled} />
          ))}
        </ol>
      </SortableContext>
    </DndContext>
  );
}

interface ReorderRowProps {
  item: ReorderItem;
  index: number;
  count: number;
  onMove: (index: number, delta: -1 | 1) => void;
  disabled: boolean;
}

function ReorderRow({ item, index, count, onMove, disabled }: ReorderRowProps) {
  const { setNodeRef, setActivatorNodeRef, listeners, transform, transition, isDragging } = useSortable({ id: item.id });
  const style = { transform: transform ? `translate3d(0, ${Math.round(transform.y)}px, 0)` : undefined, transition };

  return (
    <li
      ref={setNodeRef}
      style={style}
      className={`flex items-center gap-2 bg-surface py-2 pr-5 pl-2 ${isDragging ? "relative z-10 shadow-lg" : ""}`}
    >
      <span
        ref={setActivatorNodeRef}
        {...listeners}
        aria-hidden="true"
        className={`flex size-11 shrink-0 touch-none items-center justify-center rounded-lg text-ink-muted ${
          disabled ? "opacity-35" : isDragging ? "cursor-grabbing" : "cursor-grab hover:bg-canvas"
        }`}
      >
        <GripIcon className="size-5" />
      </span>
      <span aria-hidden="true" className="w-6 shrink-0 text-right text-body-sm text-ink-muted tabular-nums">
        {index + 1}
      </span>
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1 pl-1">
        <span className="min-w-0 truncate text-body-sm font-semibold text-ink">{item.name}</span>
        {item.isVisible ? null : <Badge tone="neutral">Hidden</Badge>}
      </div>
      <button
        type="button"
        id={`reorder-up-${item.id}`}
        onClick={() => onMove(index, -1)}
        disabled={disabled || index === 0}
        aria-label={`Move ${item.name} up`}
        className={MOVE_BUTTON}
      >
        <ChevronDownIcon className="size-5 rotate-180" />
      </button>
      <button
        type="button"
        id={`reorder-down-${item.id}`}
        onClick={() => onMove(index, 1)}
        disabled={disabled || index === count - 1}
        aria-label={`Move ${item.name} down`}
        className={MOVE_BUTTON}
      >
        <ChevronDownIcon className="size-5" />
      </button>
    </li>
  );
}
