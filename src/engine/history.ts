// Finished games, and what they say about each player.
import { apply, best, dealerOf, newGame, total, type Game, type Move, type Target } from './game';

export type Mode = 'score' | 'play';
export interface Result {
  /** When it finished, in ms. The caller supplies it: the engine has no clock. */
  at: number;
  mode: Mode;
  target: Target;
  rounds: number;
  winner: string;
  players: { name: string; total: number; best: number }[];
}
export interface Stats { name: string; games: number; wins: number; highestBank: number; highestFinish: number }

/** The result of a finished game, or null while it is not over. */
export function resultOf(g: Game, mode: Mode, at: number): Result | null {
  const winner = g.players.find((p) => p.id === g.winner);
  if (g.phase !== 'gameOver' || !winner) return null;
  return {
    at, mode, target: g.target, rounds: g.round, winner: winner.name,
    players: g.players.map((p) => ({ name: p.name, total: total(p), best: best(p) })),
  };
}

const key = (name: string) => name.trim().toLowerCase();

/** One line per name, best first. Players are the same person if their names match. */
export function statsOf(results: readonly Result[]): Stats[] {
  const all = new Map<string, Stats>();
  for (const r of results) {
    for (const p of r.players) {
      const s = all.get(key(p.name)) ?? { name: p.name, games: 0, wins: 0, highestBank: 0, highestFinish: 0 };
      all.set(key(p.name), {
        name: p.name, // as last typed
        games: s.games + 1,
        wins: s.wins + (key(r.winner) === key(p.name) ? 1 : 0),
        highestBank: Math.max(s.highestBank, p.best),
        highestFinish: Math.max(s.highestFinish, p.total),
      });
    }
  }
  return [...all.values()].sort((a, b) => b.wins - a.wins || b.highestFinish - a.highestFinish || a.name.localeCompare(b.name));
}

/** Undoing the winning move takes that game, the latest of its mode, out again. */
export function withoutLast(results: readonly Result[], mode: Mode): Result[] {
  const at = results.findLastIndex((r) => r.mode === mode);
  return results.filter((_, i) => i !== at);
}

/** Results from storage, leaving out any that are damaged. */
export function parseResults(raw: string | null): Result[] {
  try {
    const list: unknown = JSON.parse(raw ?? '[]');
    return Array.isArray(list) ? list.filter(isResult) : [];
  } catch {
    return [];
  }
}
function isResult(r: unknown): r is Result {
  const x = r as Result | null;
  return typeof x?.at === 'number' && (x.mode === 'score' || x.mode === 'play') && typeof x.rounds === 'number' && typeof x.winner === 'string'
    && Array.isArray(x.players) && x.players.every((p) => typeof p?.name === 'string' && typeof p.total === 'number' && typeof p.best === 'number');
}

/**
 * The same game in play, without the games before it. Undo then stops at the
 * start of this game, so it is only for when the list has grown long.
 */
export function trim(moves: readonly Move[]): Move[] {
  const at = moves.findLastIndex((m) => m.type === 'start' || m.type === 'rematch');
  if (at < 0) return [...moves];
  const g = moves.slice(0, at + 1).reduce(apply, newGame);
  const count = g.players.length;
  // Players are numbered in the order they are added, so the ids change.
  const renumber = (id: number) => (id < g.nextId ? g.players.findIndex((p) => p.id === id) + 1 : id - g.nextId + count + 1);
  return [
    ...g.players.map((p): Move => ({ type: 'addPlayer', name: p.name })),
    { type: 'setTarget', target: g.target },
    { type: 'setDealer', player: renumber(dealerOf(g)!.id) },
    { type: 'start' },
    ...moves.slice(at + 1).map((m): Move => {
      const next = { ...m };
      if ('player' in next) next.player = renumber(next.player);
      if ('to' in next && next.type !== 'movePlayer' && next.to !== null) next.to = renumber(next.to);
      return next;
    }),
  ];
}
