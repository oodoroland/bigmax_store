import { AlertIcon } from "@/components/icons";

/**
 * Form-level error. role="alert" announces it to screen readers as soon as it appears;
 * the request reference helps staff report a problem without exposing internals.
 */
export function FormAlert({ message, requestId }: { message: string; requestId?: string | null }) {
  return (
    <div
      role="alert"
      className="flex gap-3 rounded-lg border border-danger/25 bg-danger/5 px-4 py-3 text-body-sm text-danger"
    >
      <AlertIcon className="mt-0.5 size-5 shrink-0" />
      <div>
        <p className="font-medium">{message}</p>
        {requestId ? <p className="mt-1 text-small">Reference: {requestId}</p> : null}
      </div>
    </div>
  );
}
