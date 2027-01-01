import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import type { DisplayError } from "@/lib/api/error-message";

interface FormErrorAlertProps {
  error: DisplayError | null;
  /** The save hit a version conflict: offer to continue from what is saved now. */
  conflict: boolean;
  onLoadLatest: () => void;
  loadingLatest: boolean;
  /** The last "Load latest version" attempt failed; the button stays so staff can retry. */
  loadLatestFailed?: boolean;
}

/** Form-level error at the top of a catalog drawer. */
export function FormErrorAlert({ error, conflict, onLoadLatest, loadingLatest, loadLatestFailed = false }: FormErrorAlertProps) {
  if (!error) return null;
  return (
    <div className="space-y-2">
      <FormAlert message={error.message} requestId={error.requestId} />
      {conflict ? (
        <Button variant="secondary" onClick={onLoadLatest} pending={loadingLatest} pendingLabel="Loading latest…">
          Load latest version
        </Button>
      ) : null}
      {conflict && loadLatestFailed ? (
        <p role="alert" className="text-body-sm text-danger">
          Could not load the latest version. Check your connection and try again.
        </p>
      ) : null}
    </div>
  );
}
