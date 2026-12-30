// Turns a spoken phrase into moves. All or nothing: one word that is not
// understood, or one move the rules refuse, and the phrase changes nothing.
// Table talk, a phrase that names no card, is ignored without a word.
import {
  activePlayers, apply, refusal, secondChanceTakers,
  type Game, type Modifier, type Move, type NumberCard,
} from './game';

export type Heard = { kind: 'moves'; moves: Move[] } | { kind: 'undo' } | { kind: 'unclear'; why: string } | { kind: 'ignored' };

const WORDS: Record<string, string> = {
  zero: '0', nought: '0', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', ten: '10', eleven: '11', twelve: '12',
};
/** Everyday words that sound like a number. Alone they prove nothing about a card. */
const SOUNDS_LIKE: Record<string, string> = {
  won: '1', to: '2', too: '2', tree: '3', free: '3', for: '4', fore: '4', ate: '8',
};
const FILLER = new Set(['and', 'a', 'an', 'the', 'gets', 'get', 'got', 'has', 'draws', 'drew', 'takes', 'card', 'is', 'then', 'please', 'um', 'uh', 'oh']);
const STAY = new Set(['stay', 'stays', 'staying', 'stick', 'sticks', 'sticking', 'stuck', 'bank', 'banks']);
const FREEZE = new Set(['freeze', 'freezes', 'frozen', 'frieze']);

function spoken(text: string): string[] {
  return text
    .toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f'’]/g, '')
    .replace(/\+/g, ' plus ')
    .replace(/\b2nd\b/g, 'second')
    .replace(/[x×]\s*2\b|\b2\s*[x×](?![a-z])/g, ' double ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim().split(' ').filter(Boolean);
}
const meaning = (w: string) => WORDS[w] ?? SOUNDS_LIKE[w] ?? w;
const tokens = (text: string) => spoken(text).map(meaning);

/** Does a phrase name a card, going by words that can hardly mean anything else? Names are skipped. */
function namesCard(raw: string[], names: { words: string[] }[]): boolean {
  const words = raw.map(meaning);
  for (let i = 0; i < words.length; i++) {
    const name = names.find((n) => n.words.every((w, k) => words[i + k] === w));
    if (name) { i += name.words.length - 1; continue; }
    if (/^\d+$/.test(words[i]!) && !(raw[i]! in SOUNDS_LIKE)) return true;
    if (FREEZE.has(words[i]!) || /^doubles?$/.test(words[i]!)) return true;
    const pair = `${words[i]} ${words[i + 1]}`;
    if (/^(flip 3|times 2|second chance|plus (2|4|6|8|10))$/.test(pair)) return true;
  }
  return false;
}

/** Recognisers join spoken digits: "seven nine" arrives as "79". */
function numbersIn(word: string): NumberCard[] | null {
  if (!/^\d+$/.test(word)) return null;
  if (Number(word) <= 12 && String(Number(word)) === word) return [Number(word) as NumberCard];
  // With a 1 inside, "112" could be 11,2 or 1,12 or 1,1,2: do not guess.
  if (word.length > 4 || word.includes('1')) return null;
  return [...word].map((d) => Number(d) as NumberCard);
}

export function interpret(text: string, game: Game, current: number | null): Heard {
  const raw = spoken(text);
  const words = raw.map(meaning);
  if (words[0] === 'undo' && words.length === 1) return { kind: 'undo' };
  if (game.phase !== 'playing') return { kind: 'ignored' };

  const names = game.players
    .map((p) => ({ id: p.id, words: tokens(p.name) }))
    .filter((n) => n.words.length > 0)
    .sort((a, b) => b.words.length - a.words.length);
  const card = namesCard(raw, names);
  const soundsLike = raw.some((w) => w in SOUNDS_LIKE);
  const hasName = names.some((n) => ` ${words.join(' ')} `.includes(` ${n.words.join(' ')} `));
  // "and for the" is talk. "for" alone, or "Sam ate", is a card misheard.
  if (!card && soundsLike && words.length > 1 && !hasName) return { kind: 'ignored' };
  const unclear = (why: string): Heard => (card || !soundsLike ? { kind: 'unclear', why } : { kind: 'ignored' });

  let at = 0;
  const takeName = (): number | null => {
    const hit = names.find((n) => n.words.every((w, i) => words[at + i] === w));
    if (!hit) return null;
    at += hit.words.length;
    return hit.id;
  };
  const skipFiller = () => { while (FILLER.has(words[at] ?? '')) at++; };

  let state = game;
  let who = current;
  let named: number | null = null; // a name not yet followed by a card
  const moves: Move[] = [];
  let problem: string | null = null;
  const add = (m: Move) => {
    problem = refusal(state, m);
    if (problem === null) { state = apply(state, m); moves.push(m); }
  };
  /** The player an action lands on: the name after it, the name before it, or the only one left. */
  const recipient = (): number | null => {
    skipFiller();
    const after = takeName();
    if (after !== null) return after;
    if (named !== null) { const n = named; who = current; return n; }
    const active = activePlayers(state);
    return active.length === 1 ? active[0]!.id : null;
  };

  while (at < words.length && problem === null) {
    skipFiller();
    if (at >= words.length) break;
    const name = takeName();
    if (name !== null) { who = name; named = name; continue; }
    if (who === null) return unclear('Whose card?');

    const word = words[at]!;
    const next = words[at + 1];
    const cards = numbersIn(word);
    if (cards) {
      at++;
      for (const n of cards) if (problem === null) add({ type: 'number', player: who, card: n });
    } else if (word === 'plus' && ['2', '4', '6', '8', '10'].includes(next ?? '')) {
      at += 2;
      add({ type: 'modifier', player: who, card: `+${next}` as Modifier });
    } else if (word === 'double' || word === 'doubles' || (word === 'times' && next === '2')) {
      at += word === 'times' ? 2 : 1;
      add({ type: 'modifier', player: who, card: 'x2' });
    } else if (STAY.has(word)) {
      at++;
      add({ type: 'stay', player: who });
    } else if (FREEZE.has(word) || (word === 'flip' && next === '3')) {
      const type = word === 'flip' ? 'flip3' : 'freeze';
      at += word === 'flip' ? 2 : 1;
      const to = recipient();
      if (to === null) return unclear(type === 'freeze' ? 'Freeze who?' : 'Flip Three for who?');
      add({ type, player: who, to });
    } else if (word === 'second' && next === 'chance') {
      at += 2;
      const holder = state.players.find((p) => p.id === who);
      if (!holder?.secondChance) add({ type: 'secondChance', player: who, to: who });
      else {
        const takers = secondChanceTakers(state, who);
        skipFiller();
        const to = takeName() ?? (takers.length === 1 ? takers[0]!.id : null);
        if (to === null && takers.length > 0) return unclear('Give the Second Chance to who?');
        add({ type: 'secondChance', player: who, to });
      }
    } else {
      return card ? unclear(`Did not understand “${word}”`) : { kind: 'ignored' };
    }
    named = null;
  }
  if (problem !== null) return unclear(problem);
  return moves.length > 0 ? { kind: 'moves', moves } : { kind: 'ignored' };
}

/** Words to hint to the recogniser. */
export const vocabulary = (game: Game): string[] => [
  ...game.players.map((p) => p.name),
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
  'plus two', 'plus four', 'plus six', 'plus eight', 'plus ten', 'times two', 'stay', 'stick', 'freeze', 'flip three', 'second chance', 'undo',
];
