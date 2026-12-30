import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useRef, useState } from 'react';
import { parseResults, withoutLast, type Mode, type Result } from '../engine/history';

const HISTORY_KEY = 'flip7cards.history.v1';

/** Finished games, kept on the phone. */
export function useHistory() {
  const [results, setResults] = useState<Result[]>([]);
  const [loaded, setLoaded] = useState(false);
  const latest = useRef(results);
  /** If the history could not be read, never write over it. */
  const readable = useRef(false);

  useEffect(() => {
    let live = true;
    AsyncStorage.getItem(HISTORY_KEY)
      .then((raw) => { readable.current = true; latest.current = parseResults(raw); })
      .catch(() => {})
      .then(() => { if (live) { setResults(latest.current); setLoaded(true); } });
    return () => { live = false; };
  }, []);

  const save = useCallback((next: Result[]) => {
    latest.current = next;
    setResults(next);
    if (readable.current) AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(next)).catch(() => {});
  }, []);
  const add = useCallback((r: Result) => save([...latest.current, r]), [save]);
  const takeBack = useCallback((mode: Mode) => save(withoutLast(latest.current, mode)), [save]);
  return { results, loaded, add, takeBack };
}
export type History = ReturnType<typeof useHistory>;
