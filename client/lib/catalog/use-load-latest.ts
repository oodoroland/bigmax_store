import { useState } from "react";
import type { QueryObserverResult } from "@tanstack/react-query";

/**
 * "Load latest version" after a version conflict. Refetches the list and hands over the fresh
 * record (null if it is no longer in the list). The cache is not trusted: it may predate the
 * change that caused the conflict. If the refetch fails, nothing is handed over, so the form
 * keeps its edits and the conflict, and staff can try again.
 */
export function useLoadLatest<T extends { id: string }>(
  refetch: () => Promise<QueryObserverResult<readonly T[]>>,
  id: string | undefined,
  onLoaded: (latest: T | null) => void,
) {
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  const load = async () => {
    if (loading) return;
    setLoading(true);
    setFailed(false);
    const result = await refetch();
    setLoading(false);
    if (result.isError || !result.data) {
      setFailed(true);
      return;
    }
    onLoaded(result.data.find((item) => item.id === id) ?? null);
  };

  return { load, loading, failed };
}
