import { useCallback, useEffect, useRef, useState } from 'react';
import { message } from './api';

export function useAsync<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [state, setState] = useState<{ data?: T; error?: string; loading: boolean }>({ loading: true });
  const latest = useRef(0);
  const run = useCallback(async () => {
    const id = ++latest.current;
    setState((s) => ({ data: s.data, loading: true }));
    try {
      const data = await fn();
      if (id === latest.current) setState({ data, loading: false });
    } catch (e) {
      if (id === latest.current) setState({ error: message(e), loading: false });
    }
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { void run(); return () => { latest.current++; }; }, [run]);
  return { ...state, reload: run };
}

/** localStorage that never throws (private mode, blocked storage). */
export const storage = {
  get<T>(key: string, fallback: T): T {
    try { return JSON.parse(localStorage.getItem(key) ?? '') as T; } catch { return fallback; }
  },
  set(key: string, value: unknown) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* ignore */ }
  },
};
