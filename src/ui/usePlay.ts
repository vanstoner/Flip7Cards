import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { replay, TARGETS, type Target } from '../engine/game';
import { resultOf } from '../engine/history';
import { newPlay, parsePlay, PERSON, type Play } from '../engine/play';
import type { History } from './useHistory';
import { buzz } from './useGame';

const PLAY_KEY = 'flip7cards.play.v1';
interface Saved { me: string; target: Target; play: Play | null }
const START: Saved = { me: '', target: 200, play: null };

function parse(raw: string | null): Saved {
  try {
    const x = JSON.parse(raw ?? 'null') as Partial<Saved> | null;
    return {
      me: typeof x?.me === 'string' ? x.me : '',
      target: TARGETS.find((t) => t === x?.target) ?? 200,
      play: parsePlay(x?.play),
    };
  } catch {
    return START;
  }
}

/** The game against the computer. No undo: it would show the next card. */
export function usePlay({ add: keep }: History) {
  const [saved, setSaved] = useState(START);
  const [loaded, setLoaded] = useState(false);
  const latest = useRef(saved);
  const { play } = saved;
  const game = useMemo(() => (play ? replay(play.moves) : null), [play]);

  useEffect(() => {
    let live = true;
    AsyncStorage.getItem(PLAY_KEY).catch(() => null).then((raw) => {
      if (!live) return;
      latest.current = parse(raw);
      setSaved(latest.current);
      setLoaded(true);
    });
    return () => { live = false; };
  }, []);

  const save = useCallback((change: Partial<Saved>) => {
    latest.current = { ...latest.current, ...change };
    setSaved(latest.current);
    AsyncStorage.setItem(PLAY_KEY, JSON.stringify(latest.current)).catch(() => {});
  }, []);

  /** Move the game on. Taps can arrive between renders, so it works from the newest state. */
  const change = useCallback((how: (p: Play) => Play) => {
    const old = latest.current.play;
    if (!old) return;
    const next = how(old);
    if (next === old) return;
    const before = replay(old.moves);
    const after = replay(next.moves);
    save({ play: next });
    const mine = (g: typeof after) => g.players.find((p) => p.id === PERSON)!.status;
    if (mine(after) === 'bust' && mine(before) !== 'bust') buzz('bad');
    else if (after.phase !== before.phase) buzz('good');
    else if (before.players[0] !== after.players[0]) buzz('tap');
    const result = before.phase === 'gameOver' ? null : resultOf(after, 'play', Date.now());
    if (result) keep(result);
  }, [keep, save]);

  const start = useCallback(() => save({ play: newPlay(Math.floor(Math.random() * 2 ** 31), latest.current.me, latest.current.target) }), [save]);
  const leave = useCallback(() => save({ play: null }), [save]);
  return { ...saved, game, loaded, save, change, start, leave };
}
export type PlayControls = ReturnType<typeof usePlay>;
