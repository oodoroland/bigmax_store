import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { toDisplayError } from "@/lib/api/error-message";

interface LoadErrorProps {
  error: unknown;
  onRetry: () => void;
  /** True while the retry is in flight. */
  retrying: boolean;
}

/**
 * A list or page that could not load at all. Use only when there is no data to show: a failed
 * background refresh keeps the cached data on screen instead.
 */
export function LoadError({ error, onRetry, retrying }: LoadErrorProps) {
  const display = toDisplayError(error);
  return (
    <div className="space-y-4">
      <FormAlert message={display.message} requestId={display.requestId} />
      <Button variant="secondary" onClick={onRetry} pending={retrying} pendingLabel="Trying again…">
        Try again
      </Button>
    </div>
  );
}
