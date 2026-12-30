// The rules of Flip 7 (publisher's ruleset 3.1) as a fold over a list of moves.
// Nothing derived is stored: undo is "drop the last move and fold again".

export type NumberCard = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;
export type Modifier = '+2' | '+4' | '+6' | '+8' | '+10' | 'x2';
export type Target = 100 | 200 | 300;
export type Action = 'freeze' | 'flip3';

export const NUMBERS: readonly NumberCard[] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
export const MODIFIERS: readonly Modifier[] = ['+2', '+4', '+6', '+8', '+10', 'x2'];
export const TARGETS: readonly Target[] = [100, 200, 300];
export const FLIP7_BONUS = 15;
export const MIN_PLAYERS = 2;

export type Move =
  | { type: 'addPlayer'; name: string }
  | { type: 'removePlayer'; player: number }
  | { type: 'movePlayer'; player: number; to: number } // to: place in the list, from 0
  | { type: 'setDealer'; player: number }
  | { type: 'setTarget'; target: Target }
  | { type: 'start' }
  | { type: 'number'; player: number; card: NumberCard }
  | { type: 'modifier'; player: number; card: Modifier }
  | { type: 'secondChance'; player: number; to: number | null } // to null: nobody can take it
  | { type: Action; player: number; to: number }
  | { type: 'stay'; player: number }
  | { type: 'nextRound' }
  | { type: 'rematch' }
  | { type: 'newGame' }; // back to setup, keeping the players

export type Status = 'active' | 'stayed' | 'frozen' | 'bust' | 'flip7';

export interface Player {
  id: number;
  name: string;
  numbers: NumberCard[];
  modifiers: Modifier[];
  secondChance: boolean;
  status: Status;
  /** The number that bust them, to show on the table. */
  bustOn: NumberCard | null;
  /** Total from finished rounds. */
  banked: number;
  /** Highest score banked in one finished round of this game. */
  bestBefore: number;
}

export interface Game {
  phase: 'setup' | 'playing' | 'roundOver' | 'gameOver';
  target: Target;
  /** In seating order. */
  players: Player[];
  /** Who deals this round. Null in setup until chosen: see dealerOf. */
  dealer: number | null;
  round: number;
  /** Index in players of whose turn it is; -1 unless playing. */
  turn: number;
  /** Set while a player must take cards for Flip Three. */
  flip3: { player: number; left: number; pending: { action: Action; by: number; to: number }[] } | null;
  winner: number | null;
  nextId: number;
}

export const newGame: Game = {
  phase: 'setup', target: 200, players: [], dealer: null, round: 0, turn: -1, flip3: null, winner: null, nextId: 1,
};

export function roundScore(p: Pick<Player, 'numbers' | 'modifiers' | 'status'>): number {
  if (p.status === 'bust') return 0;
  const sum = p.numbers.reduce<number>((a, b) => a + b, 0) * (p.modifiers.includes('x2') ? 2 : 1);
  const plus = p.modifiers.reduce((a, m) => a + (m === 'x2' ? 0 : Number(m)), 0);
  return sum + plus + (p.numbers.length === 7 ? FLIP7_BONUS : 0);
}

/** Total including this round, once the round score is submitted. */
export function total(p: Player): number {
  return p.banked + (p.status === 'active' ? 0 : roundScore(p));
}

/** Highest score banked in one round of this game, this round included. */
export const best = (p: Player) => Math.max(p.bestBefore, p.status === 'active' ? 0 : roundScore(p));

const isActive = (p: Player) => p.status === 'active';
export const activePlayers = (g: Game) => g.players.filter(isActive);
export const holdsCards = (p: Player) => p.numbers.length + p.modifiers.length > 0 || p.secondChance;
/** Who may receive a Second Chance drawn by a player who already holds one. */
export const secondChanceTakers = (g: Game, player: number) =>
  g.players.filter((p) => p.id !== player && isActive(p) && !p.secondChance);

/** The dealer. Unless one is chosen the last player deals, so the first gets the first card. */
export const dealerOf = (g: Game): Player | undefined => g.players.find((p) => p.id === g.dealer) ?? g.players.at(-1);
/** The player below someone in the list; below the last is the first. */
export const playerAfter = (g: Game, id: number): Player => g.players[(g.players.findIndex((p) => p.id === id) + 1) % g.players.length]!;

/** Why a move is not allowed now, or null when it is. */
export function refusal(g: Game, m: Move): string | null {
  switch (m.type) {
    case 'addPlayer': {
      const name = m.name.trim();
      if (g.phase !== 'setup') return 'The game has started';
      if (!name) return 'Type a name';
      if (g.players.some((p) => p.name.toLowerCase() === name.toLowerCase())) return `${name} is already playing`;
      return null;
    }
    case 'removePlayer':
      return g.phase === 'setup' && g.players.some((p) => p.id === m.player) ? null : 'Cannot remove that player';
    case 'movePlayer': {
      const from = g.players.findIndex((p) => p.id === m.player);
      const ok = g.phase === 'setup' && from >= 0 && Number.isInteger(m.to) && m.to >= 0 && m.to < g.players.length && m.to !== from;
      return ok ? null : 'Cannot move that player there';
    }
    case 'setDealer':
      return g.phase === 'setup' && g.players.some((p) => p.id === m.player) ? null : 'Choose the first dealer before the game starts';
    case 'setTarget':
      return g.phase === 'setup' && TARGETS.includes(m.target) ? null : 'The target is fixed once the game starts';
    case 'start':
      if (g.phase !== 'setup') return 'The game has started';
      return g.players.length >= MIN_PLAYERS ? null : `Add at least ${MIN_PLAYERS} players`;
    case 'nextRound':
      return g.phase === 'roundOver' ? null : 'The round is not over';
    case 'rematch':
      return g.phase === 'gameOver' ? null : 'The game is not over';
    case 'newGame':
      return g.phase === 'setup' ? 'Already setting up' : null;
  }
  if (g.phase !== 'playing') return 'No round in play';
  const p = g.players.find((x) => x.id === m.player);
  if (!p || !isActive(p)) return `${p?.name ?? 'That player'} is out of this round`;
  if (g.flip3 && g.flip3.player !== p.id) {
    return `${g.players.find((x) => x.id === g.flip3?.player)?.name} is taking Flip Three cards`;
  }
  switch (m.type) {
    case 'number':
      return NUMBERS.includes(m.card) ? null : 'No such card';
    case 'modifier':
      if (!MODIFIERS.includes(m.card)) return 'No such card';
      return p.modifiers.includes(m.card) ? `${p.name} already has ${m.card}: the deck has only one` : null;
    case 'stay':
      if (g.flip3) return `${p.name} must take ${g.flip3.left} more`;
      return holdsCards(p) ? null : `${p.name} needs a card before staying`;
    case 'freeze':
    case 'flip3':
      return g.players.some((x) => x.id === m.to && isActive(x)) ? null : 'Choose a player still in the round';
    case 'secondChance': {
      if (!p.secondChance) return m.to === p.id ? null : `${p.name} keeps their first Second Chance`;
      const takers = secondChanceTakers(g, p.id);
      if (m.to === null) return takers.length === 0 ? null : 'Someone can take the Second Chance';
      return takers.some((x) => x.id === m.to) ? null : 'Choose an active player without a Second Chance';
    }
  }
}

/** Apply one move. A refused move returns the same state object. */
export function apply(g: Game, m: Move): Game {
  if (refusal(g, m) !== null) return g;
  switch (m.type) {
    case 'addPlayer':
      return { ...g, nextId: g.nextId + 1, players: [...g.players, freshPlayer(g.nextId, m.name.trim())] };
    case 'removePlayer':
      return { ...g, dealer: g.dealer === m.player ? null : g.dealer, players: g.players.filter((p) => p.id !== m.player) };
    case 'movePlayer': {
      const players = g.players.filter((p) => p.id !== m.player);
      players.splice(m.to, 0, g.players.find((p) => p.id === m.player)!);
      return { ...g, players };
    }
    case 'setDealer':
      return { ...g, dealer: m.player };
    case 'setTarget':
      return { ...g, target: m.target };
    case 'start':
      return deal(g, 1, dealerOf(g)!.id);
    case 'nextRound':
      return deal(g, g.round + 1, playerAfter(g, g.dealer!).id);
    case 'rematch':
      return deal(g, 1, playerAfter(g, g.dealer!).id);
    case 'newGame':
      return { ...newGame, target: g.target, nextId: g.nextId, players: g.players.map((p) => freshPlayer(p.id, p.name)) };
  }

  // A card, or a stay, by an active player.
  const from = g.players.findIndex((p) => p.id === m.player);
  let next: Game = { ...g };
  // Outside Flip Three the turn passes on from this player. During it, the turn
  // was already passed on when the Flip Three was played.
  if (!g.flip3) next.turn = from + 1;
  else next.flip3 = { ...g.flip3, left: g.flip3.left - 1 };

  switch (m.type) {
    case 'number':
      next = edit(next, m.player, (p) => {
        if (!p.numbers.includes(m.card)) {
          const numbers = [...p.numbers, m.card];
          return { ...p, numbers, status: numbers.length === 7 ? 'flip7' : 'active' };
        }
        return p.secondChance ? { ...p, secondChance: false } : { ...p, status: 'bust', bustOn: m.card };
      });
      break;
    case 'modifier':
      next = edit(next, m.player, (p) => ({ ...p, modifiers: [...p.modifiers, m.card] }));
      break;
    case 'secondChance':
      if (m.to !== null) next = edit(next, m.to, (p) => ({ ...p, secondChance: true }));
      break;
    case 'stay':
      next = edit(next, m.player, (p) => ({ ...p, status: 'stayed' }));
      break;
    case 'freeze':
    case 'flip3':
      next = next.flip3
        ? { ...next, flip3: { ...next.flip3, pending: [...next.flip3.pending, { action: m.type, by: m.player, to: m.to }] } }
        : resolve(next, m.type, m.to);
      break;
  }
  return settle(next);
}

export const replay = (moves: readonly Move[]): Game => moves.reduce(apply, newGame);

/** Moves read from storage: all of them, or none if any is damaged or not legal now. */
export function legalMoves(list: unknown): Move[] {
  if (!Array.isArray(list)) return [];
  try {
    let state = newGame;
    for (const m of list as Move[]) {
      const next = apply(state, m);
      if (next === state) return [];
      state = next;
    }
    return list as Move[];
  } catch {
    return [];
  }
}

function freshPlayer(id: number, name: string): Player {
  return { id, name, numbers: [], modifiers: [], secondChance: false, status: 'active', bustOn: null, banked: 0, bestBefore: 0 };
}

function deal(g: Game, round: number, dealer: number): Game {
  const players = g.players.map((p) => ({ ...freshPlayer(p.id, p.name), ...(round > 1 && { banked: total(p), bestBefore: best(p) }) }));
  const turn = players.findIndex((p) => p.id === playerAfter(g, dealer).id);
  return { ...g, phase: 'playing', round, players, dealer, turn, flip3: null, winner: null };
}

function edit(g: Game, id: number, change: (p: Player) => Player): Game {
  return { ...g, players: g.players.map((p) => (p.id === id ? change(p) : p)) };
}

function resolve(g: Game, action: Action, to: number): Game {
  if (action === 'freeze') return edit(g, to, (p) => ({ ...p, status: 'frozen' }));
  return { ...g, flip3: { player: to, left: 3, pending: [] } };
}

/** Finish Flip Three, end the round or the game, and find whose turn it is. */
function settle(g: Game): Game {
  if (g.players.some((p) => p.status === 'flip7')) {
    return endRound({ ...g, players: g.players.map((p) => (isActive(p) ? { ...p, status: 'stayed' } : p)) });
  }
  let next = g;
  if (next.flip3) {
    const { player, left, pending } = next.flip3;
    const bust = next.players.some((p) => p.id === player && p.status === 'bust');
    if (bust || left === 0) {
      next = { ...next, flip3: null };
      // Actions revealed during the three resolve now, in order. A Flip Three
      // carries the rest with it, to resolve after its own cards.
      const queue = pending.filter((a) => !(bust && a.by === player));
      while (queue.length > 0) {
        const { action, to } = queue.shift()!;
        if (!next.players.some((p) => p.id === to && isActive(p))) continue;
        next = resolve(next, action, to);
        if (next.flip3) {
          next = { ...next, flip3: { ...next.flip3, pending: queue } };
          break;
        }
      }
    }
  }
  if (activePlayers(next).length === 0) return endRound(next);
  if (next.flip3) return next;
  const n = next.players.length;
  let turn = next.turn % n;
  while (!isActive(next.players[turn]!)) turn = (turn + 1) % n;
  return { ...next, turn };
}

function endRound(g: Game): Game {
  const totals = g.players.map(total);
  const best = Math.max(...totals);
  const leaders = g.players.filter((_, i) => totals[i] === best);
  const done = best >= g.target && leaders.length === 1;
  return { ...g, phase: done ? 'gameOver' : 'roundOver', turn: -1, flip3: null, winner: done ? leaders[0]!.id : null };
}

/** The player the next card belongs to. */
export function currentPlayer(g: Game): Player | null {
  if (g.phase !== 'playing') return null;
  if (g.flip3) return g.players.find((p) => p.id === g.flip3!.player) ?? null;
  return g.players[g.turn % g.players.length] ?? null;
}
