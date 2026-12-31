import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import type { DisplayError } from "@/lib/api/error-message";

interface FormErrorAlertProps {
  error: DisplayError | null;
  /** The save hit a version conflict: offer to continue from what is saved now. */
  conflict: boolean;
  onLoadLatest: () => void;
  loadingLatest: boolean;
}

/** Form-level error at the top of a catalog drawer. */
export function FormErrorAlert({ error, conflict, onLoadLatest, loadingLatest }: FormErrorAlertProps) {
  if (!error) return null;
  return (
    <div className="space-y-2">
      <FormAlert message={error.message} requestId={error.requestId} />
      {conflict ? (
        <Button variant="secondary" onClick={onLoadLatest} pending={loadingLatest} pendingLabel="Loading latest…">
          Load latest version
        </Button>
      ) : null}
    </div>
  );
}
