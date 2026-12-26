import { useCallback, useEffect, useState } from "react";
import { api } from "./api";

// Loads data from the backend: const { data, error, reload } = useLoad("/shops")
// Pass null as the path to load nothing yet.
export function useLoad(path) {
  const [result, setResult] = useState({ path: null, data: null, error: "" });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!path) return;
    let cancelled = false; // ignore the answer if the page moved on meanwhile
    api(path)
      .then((data) => !cancelled && setResult({ path, data, error: "" }))
      .catch((err) => !cancelled && setResult({ path, data: null, error: err.message }));
    return () => {
      cancelled = true;
    };
  }, [path, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const isCurrent = result.path === path; // don't show old data for a new path
  return { data: isCurrent ? result.data : null, error: isCurrent ? result.error : "", reload };
}
