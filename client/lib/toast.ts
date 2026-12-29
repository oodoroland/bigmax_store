/**
 * Toast queue for short outcome messages ("“Tablets” archived."). Use for results of finished
 * actions only; errors staff must act on stay inline (field errors, dialogs, load errors).
 * Module-level store read by <Toaster> via useSyncExternalStore: callable from anywhere.
 */
export type ToastTone = "success" | "error";

export interface Toast {
  id: number;
  tone: ToastTone;
  message: string;
}

const MAX_TOASTS = 3;
const EMPTY: readonly Toast[] = [];

let toasts: readonly Toast[] = EMPTY;
let nextId = 1;
const listeners = new Set<() => void>();

function emit(next: readonly Toast[]) {
  toasts = next;
  for (const listener of listeners) listener();
}

function show(tone: ToastTone, message: string): number {
  const id = nextId++;
  // Newest last; the oldest is dropped once the stack is full.
  emit([...toasts, { id, tone, message }].slice(-MAX_TOASTS));
  return id;
}

export const toast = {
  success: (message: string) => show("success", message),
  error: (message: string) => show("error", message),
  dismiss: (id: number) => emit(toasts.filter((item) => item.id !== id)),
};

export function subscribeToasts(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const getToasts = () => toasts;
export const getServerToasts = () => EMPTY;
