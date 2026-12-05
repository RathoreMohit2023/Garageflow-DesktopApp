import { useCallback, useEffect, useRef, useState } from 'react';
import AppStorage from '../firebase/AppStorage';

/**
 * Live JSON value for a workshop-data key (tenants/{id}/kv/{key}).
 * Updates in real time when mobile (or another desktop) changes the data.
 */
export default function useKvJson(key, fallback = []) {
  const fallbackRef = useRef(fallback);
  const [value, setValue] = useState(fallbackRef.current);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!key) return undefined;
    setLoading(true);
    const unsub = AppStorage.subscribe(
      key,
      (raw) => {
        let parsed = fallbackRef.current;
        if (raw) {
          try {
            parsed = JSON.parse(raw);
          } catch {
            parsed = fallbackRef.current;
          }
        }
        setValue(parsed);
        setLoading(false);
        setError(null);
      },
      (err) => {
        setError(err);
        setLoading(false);
      }
    );
    return unsub;
  }, [key]);

  const update = useCallback(
    (updater) => AppStorage.updateJson(key, updater, fallbackRef.current),
    [key]
  );

  return { value, loading, error, update };
}
