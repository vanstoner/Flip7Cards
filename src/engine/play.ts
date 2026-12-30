// Play mode: the deck, and the computer players. A game is a seed plus the same
// moves the scorer records, so every rule lives in game.ts. The seed settles the
// shuffles, which keeps this file pure and every game repeatable.
import {
  activePlayers, currentPlayer, holdsCards, legalMoves, MODIFIERS, NUMBERS, replay, roundScore, secondChanceTakers, total,
  type Action, type Game, type Modifier, type Move, type NumberCard, type Player, type Target,
} from './game';

export type Special = Action | 'secondChance';
export type Card = NumberCard | Modifier | Special;
export interface Play {
  seed: number;
  moves: Move[];
  /** A card the person has turned over and must still give to someone. */
  asking: Special | null;
}

export const PERSON = 1; // the id of the first player added
/** `nerve` weighs what a card may add against what a bust would lose. 1 plays the odds. */
export const CHARACTERS = [
  { name: 'Clara', about: 'Banks early', nerve: 0.55 },
  { name: 'Sid', about: 'Plays the odds', nerve: 1 },
  { name: 'Rex', about: 'Loves a risk', nerve: 1.9 },
] as const;

/** All 94 cards. */
export const DECK: readonly Card[] = [
  ...NUMBERS.flatMap((n) => Array<Card>(Math.max(1, n)).fill(n)),
  ...MODIFIERS,
  ...(['freeze', 'flip3', 'secondChance'] as const).flatMap((c) => [c, c, c]),
];

/** Fisher-Yates over a mulberry32 stream. */
export function shuffle(cards: readonly Card[], seed: number): Card[] {
  const out = [...cards];
  let a = seed | 0;
  const random = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** The card a move used, if it used one. */
export const cardOf = (m: Move): Card | null =>
  m.type === 'number' || m.type === 'modifier' ? m.card : m.type === 'freeze' || m.type === 'flip3' || m.type === 'secondChance' ? m.type : null;

export interface Piles { pile: Card[]; aside: Card[]; table: Card[] }
/** Where all the cards are. The next card is the last of `pile`, which is never empty. */
export function piles({ seed, moves }: Pick<Play, 'seed' | 'moves'>): Piles {
  let pile = shuffle(DECK, seed);
  let aside: Card[] = [];
  let table: Card[] = [];
  let shuffles = 0;
  const refill = () => {
    if (pile.length > 0) return;
    pile = shuffle(aside, seed + ++shuffles);
    aside = [];
  };
  for (const m of moves) {
    if (m.type === 'nextRound') { aside.push(...table); table = []; }
    if (cardOf(m) === null) continue;
    refill();
    table.push(pile.pop()!);
  }
  refill();
  return { pile, aside, table };
}

export function newPlay(seed: number, name: string, target: Target): Play {
  const me = name.trim() || 'Player 1';
  const others = CHARACTERS.map((c) => (c.name.toLowerCase() === me.toLowerCase() ? `${c.name} 2` : c.name));
  return {
    seed, asking: null,
    moves: [
      ...[me, ...others].map((n): Move => ({ type: 'addPlayer', name: n })),
      { type: 'setTarget', target },
      { type: 'setDealer', player: 1 + (Math.abs(seed) % 4) },
      { type: 'start' },
    ],
  };
}

const add = (play: Play, m: Move): Play => ({ ...play, moves: [...play.moves, m], asking: null });

/** Who may be given a card just turned over by p. [null] when nobody can take it. */
export function takers(g: Game, p: Player, card: Special): (number | null)[] {
  if (card !== 'secondChance') return activePlayers(g).map((x) => x.id);
  if (!p.secondChance) return [p.id];
  const ids = secondChanceTakers(g, p.id).map((x) => x.id);
  return ids.length > 0 ? ids : [null];
}

/** True when the game waits for the person to flip, stay or give a card. */
export function yourCall(play: Play, g: Game = replay(play.moves)): boolean {
  const p = currentPlayer(g);
  return p?.id === PERSON && (play.asking !== null || (!g.flip3 && holdsCards(p)));
}

/** Turn over the next card for whoever's turn it is. */
export function flip(play: Play): Play {
  const g = replay(play.moves);
  const p = currentPlayer(g);
  if (!p || play.asking) return play;
  const { pile } = piles(play);
  const card = pile.at(-1)!;
  if (typeof card === 'number') return add(play, { type: 'number', player: p.id, card });
  if (card !== 'freeze' && card !== 'flip3' && card !== 'secondChance') return add(play, { type: 'modifier', player: p.id, card });
  const able = takers(g, p, card);
  if (able.length > 1 && p.id === PERSON) return { ...play, asking: card };
  return hand(play, p.id, card, able.length > 1 ? choose(g, p, card) : able[0]!);
}

const hand = (play: Play, player: number, card: Special, to: number | null): Play =>
  card === 'secondChance' ? add(play, { type: card, player, to }) : to === null ? play : add(play, { type: card, player, to });

/** The person gives away the card they turned over. */
export const give = (play: Play, to: number): Play => (play.asking ? hand(play, PERSON, play.asking, to) : play);
export const stay = (play: Play): Play => (yourCall(play) && !play.asking ? add(play, { type: 'stay', player: PERSON }) : play);
export const nextRound = (play: Play): Play => (replay(play.moves).phase === 'roundOver' ? add(play, { type: 'nextRound' }) : play);

/** Everything that happens without the person: computer turns, and cards nobody can refuse. */
export function step(play: Play): Play {
  const g = replay(play.moves);
  const p = currentPlayer(g);
  if (!p || yourCall(play, g)) return play;
  if (p.id !== PERSON && !g.flip3 && holdsCards(p)) {
    const { nerve } = CHARACTERS[p.id - PERSON - 1]!;
    // The pile's contents, not its order: what a player counting cards would know.
    if (!wantsCard(g, p, piles(play).pile, nerve)) return add(play, { type: 'stay', player: p.id });
  }
  return flip(play);
}

export function wantsCard(g: Game, p: Player, unseen: readonly Card[], nerve: number): boolean {
  const score = roundScore(p);
  const now = p.banked + score;
  const others = g.players.filter((x) => x.id !== p.id);
  // Someone has already banked a winning total: staying below it loses for sure.
  if (others.some((x) => x.status !== 'active' && total(x) >= g.target && total(x) >= now)) return true;
  // Staying wins, as things stand.
  if (now >= g.target && others.every((x) => x.banked + roundScore(x) < now)) return false;
  if (p.secondChance) return true;
  let gain = 0;
  let busts = 0;
  for (const c of unseen) {
    if (typeof c === 'number') {
      if (p.numbers.includes(c)) busts++;
      else gain += roundScore({ ...p, numbers: [...p.numbers, c] }) - score;
    } else if (c !== 'freeze' && c !== 'flip3' && c !== 'secondChance') {
      gain += roundScore({ ...p, modifiers: [...p.modifiers, c] }) - score;
    }
  }
  return gain * nerve > busts * score;
}

/** Who a computer player gives a card to. */
export function choose(g: Game, p: Player, card: Special): number {
  const top = (list: Player[], worth: (x: Player) => number) => list.reduce((a, b) => (worth(b) > worth(a) ? b : a)).id;
  if (card === 'secondChance') return top(secondChanceTakers(g, p.id), (x) => -total(x));
  const rivals = activePlayers(g).filter((x) => x.id !== p.id);
  if (rivals.length === 0) return p.id;
  // Freeze a leader who has little to bank; flip three on whoever is likeliest to bust.
  if (card === 'freeze') return top(rivals, (x) => x.banked - roundScore(x));
  if (p.numbers.length <= 1) return p.id; // three cards are a gift this early
  return top(rivals, (x) => (x.secondChance ? 0 : x.numbers.length));
}

/** A saved game, or null if it is missing, damaged or no longer legal. */
export function parsePlay(x: unknown): Play | null {
  const p = x as Play | null;
  if (typeof p?.seed !== 'number' || ![null, 'freeze', 'flip3', 'secondChance'].includes(p.asking)) return null;
  const moves = legalMoves(p.moves);
  return moves.length > 0 && replay(moves).phase !== 'setup' ? { seed: p.seed, moves, asking: p.asking } : null;
}

const LABEL: Record<Special, string> = { freeze: 'Freeze', flip3: 'Flip Three', secondChance: 'Second Chance' };
/** What just happened, in words. */
export function describe(moves: readonly Move[]): string {
  const m = moves.at(-1);
  if (!m || !('player' in m)) return '';
  const g = replay(moves.slice(0, -1));
  const after = replay(moves).players.find((p) => p.id === m.player)!;
  const before = g.players.find((p) => p.id === m.player)!;
  const who = before.name;
  switch (m.type) {
    case 'number':
      if (after.status === 'bust') return `${who} flips a second ${m.card}. Bust!`;
      if (before.numbers.includes(m.card)) return `${who} flips a second ${m.card}. Second Chance saves them`;
      return after.status === 'flip7' ? `${who} flips ${m.card}: seven cards!` : `${who} flips ${m.card}`;
    case 'modifier': return `${who} flips ${m.card === 'x2' ? '×2' : m.card}`;
    case 'stay': return `${who} stays with ${roundScore(before)}`;
    case 'freeze': case 'flip3': case 'secondChance': {
      const to = g.players.find((p) => p.id === m.to);
      if (!to) return `${who} flips a ${LABEL[m.type]} nobody can use`;
      return to.id === m.player ? `${who} takes a ${LABEL[m.type]}` : `${who} gives ${to.name} a ${LABEL[m.type]}`;
    }
    default: return '';
  }
}
