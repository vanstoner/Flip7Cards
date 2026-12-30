import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { apply, currentPlayer, newGame, refusal, replay, type Move } from '../engine/game';
import { resultOf, trim } from '../engine/history';
import { interpret } from '../engine/voice';
import type { History } from './useHistory';

const GAME_KEY = 'flip7cards.game.v1';
const NAMES_KEY = 'flip7cards.names.v1';
const MAX_NAMES = 24;
/** Past this, opening the app drops the moves of earlier games. */
const MAX_MOVES = 1500;

const buzz = (kind: 'tap' | 'bad' | 'good') => {
  if (Platform.OS === 'web') return;
  const run = kind === 'tap'
    ? Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
    : Haptics.notificationAsync(kind === 'bad' ? Haptics.NotificationFeedbackType.Error : Haptics.NotificationFeedbackType.Success);
  run.catch(() => {});
};

/** Moves from storage, or none if they are missing, damaged or no longer legal. */
function parseMoves(raw: string | null): Move[] {
  try {
    const moves: unknown = JSON.parse(raw ?? '[]');
    if (!Array.isArray(moves)) return [];
    let state = newGame;
    for (const m of moves as Move[]) {
      const next = apply(state, m);
      if (next === state) return [];
      state = next;
    }
    return moves as Move[];
  } catch {
    return [];
  }
}

function parseNames(raw: string | null): string[] {
  try {
    const names: unknown = JSON.parse(raw ?? '[]');
    return Array.isArray(names) ? names.filter((n): n is string => typeof n === 'string') : [];
  } catch {
    return [];
  }
}

export function useGame({ add: keep, takeBack }: History) {
  const [moves, setMoves] = useState<Move[]>([]);
  const [knownNames, setKnownNames] = useState<string[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [autoNext, setAutoNext] = useState(true);
  const [chosen, setChosen] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  // Speech arrives between renders, so moves are read and written through a ref.
  const latest = useRef(moves);
  const chosenRef = useRef(chosen);

  const game = useMemo(() => replay(moves), [moves]);

  useEffect(() => {
    let live = true;
    Promise.all([AsyncStorage.getItem(GAME_KEY), AsyncStorage.getItem(NAMES_KEY)])
      .catch(() => [null, null] as const)
      .then(([g, n]) => {
        if (!live) return;
        latest.current = parseMoves(g);
        if (latest.current.length > MAX_MOVES) latest.current = trim(latest.current);
        setMoves(latest.current);
        setKnownNames(parseNames(n));
        setLoaded(true);
      });
    return () => { live = false; };
  }, []);

  useEffect(() => {
    if (loaded) AsyncStorage.setItem(GAME_KEY, JSON.stringify(moves)).catch(() => {});
  }, [loaded, moves]);

  const choose = useCallback((id: number | null) => {
    chosenRef.current = id;
    setChosen(id);
  }, []);

  /** The player the next card goes to: the one tapped, else whose turn it is. */
  const currentId = useCallback((state = replay(latest.current)) => {
    if (state.phase !== 'playing') return null;
    const picked = state.players.find((p) => p.id === chosenRef.current && p.status === 'active');
    return state.flip3 ? state.flip3.player : (picked ?? currentPlayer(state))?.id ?? null;
  }, []);

  const commit = useCallback((next: Move[], focus: number | null) => {
    latest.current = next;
    setMoves(next);
    choose(focus);
    setMessage(null);
  }, [choose]);

  /** Record moves together. Returns false, with the reason shown, if any is refused. */
  const record = useCallback((added: Move[]): boolean => {
    let state = replay(latest.current);
    for (const m of added) {
      const why = refusal(state, m);
      if (why) { setMessage(why); buzz('bad'); return false; }
      state = apply(state, m);
    }
    const last = added.at(-1);
    const actor = last && 'player' in last ? last.player : null;
    const before = replay(latest.current);
    const out = (s: typeof state) => s.players.filter((p) => p.status === 'bust').length;
    buzz(out(state) > out(before) ? 'bad' : state.phase !== before.phase ? 'good' : 'tap');
    const taken = added.flatMap((m) => (m.type === 'addPlayer' ? [m.name.trim()] : []));
    if (taken.length > 0) {
      setKnownNames((old) => {
        const names = [...taken, ...old.filter((n) => !taken.includes(n))].slice(0, MAX_NAMES);
        AsyncStorage.setItem(NAMES_KEY, JSON.stringify(names)).catch(() => {});
        return names;
      });
    }
    commit([...latest.current, ...added], autoNext ? null : actor);
    const result = before.phase === 'gameOver' ? null : resultOf(state, 'score', Date.now());
    if (result) keep(result);
    return true;
  }, [autoNext, commit, keep]);

  const undo = useCallback(() => {
    const undone = latest.current.at(-1);
    if (!undone) return;
    buzz('tap');
    const wasOver = replay(latest.current).phase === 'gameOver';
    commit(latest.current.slice(0, -1), 'player' in undone ? undone.player : null);
    if (wasOver) takeBack('score'); // only the winning move leads there, so the win is undone
  }, [commit, takeBack]);

  /** Try each way the recogniser heard it; the first that makes sense wins. */
  const hear = useCallback((alternatives: string[]) => {
    const state = replay(latest.current);
    // Table talk stays silent: a reason is shown only if the best guess named a card.
    let first: string | null = null;
    for (const [i, text] of alternatives.entries()) {
      const h = interpret(text, state, currentId(state));
      if (h.kind === 'undo') { undo(); setMessage('Heard “undo”'); return; }
      if (h.kind === 'moves') { if (record(h.moves)) setMessage(`Heard “${text.trim()}”`); return; }
      if (i === 0 && h.kind === 'unclear') first = `Heard “${text.trim()}”. ${h.why}`;
    }
    if (first) { setMessage(first); buzz('bad'); }
  }, [currentId, record, undo]);

  return {
    game, loaded, knownNames, autoNext, setAutoNext, message, setMessage,
    current: currentId(game), canUndo: moves.length > 0, choose, record, undo, hear, chosen,
  };
}

export type GameControls = ReturnType<typeof useGame>;
