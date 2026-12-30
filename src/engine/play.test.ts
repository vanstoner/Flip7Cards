import { describe as group, expect, test } from 'vitest';
import { apply, currentPlayer, newGame, refusal, replay, roundScore, total, type Move, type NumberCard } from './game';
import { cardOf, choose, DECK, describe, flip, give, newPlay, nextRound, parsePlay, PERSON, piles, shuffle, stay, step, takers, wantsCard, yourCall, type Card, type Play } from './play';

const tally = (cards: readonly Card[]) => [...cards].map(String).sort().join();
/** Play on, with the person staying at 20, until `until` says stop or the game ends. */
function run(play: Play, until: (p: Play) => boolean = () => false): Play {
  for (let i = 0; i < 5000; i++) {
    const g = replay(play.moves);
    if (g.phase === 'gameOver' || until(play)) return play;
    const me = g.players[0]!;
    if (g.phase === 'roundOver') play = nextRound(play);
    else if (!yourCall(play, g)) play = step(play);
    else if (play.asking) play = give(play, takers(g, me, play.asking).at(-1)!);
    else play = roundScore(me) >= 20 ? stay(play) : flip(play);
  }
  throw new Error('the game never ended');
}

group('2. the deck', () => {
  test('94 cards: n of each n, one 0, one of each modifier, three of each action', () => {
    expect(DECK).toHaveLength(94);
    const count = (c: Card) => DECK.filter((x) => x === c).length;
    expect([0, 1, 2, 7, 12].map((n) => count(n as NumberCard))).toEqual([1, 1, 2, 7, 12]);
    expect((['+2', '+4', '+6', '+8', '+10', 'x2'] as const).map(count)).toEqual([1, 1, 1, 1, 1, 1]);
    expect((['freeze', 'flip3', 'secondChance'] as const).map(count)).toEqual([3, 3, 3]);
  });
  test('a shuffle keeps every card, repeats for a seed and differs between seeds', () => {
    expect(tally(shuffle(DECK, 5))).toBe(tally(DECK));
    expect(shuffle(DECK, 5)).toEqual(shuffle(DECK, 5));
    expect(shuffle(DECK, 5)).not.toEqual(shuffle(DECK, 6));
  });
  test('the top card is fair: each kind turns up about as often as it should', () => {
    const n = 20000;
    let twelves = 0;
    for (let s = 0; s < n; s++) if (shuffle(DECK, s * 7919).at(-1) === 12) twelves++;
    expect(twelves / n).toBeCloseTo(12 / 94, 1);
    expect(Math.abs(twelves / n - 12 / 94)).toBeLessThan(0.01);
  });
});

test('3-6. 300 whole games: no move refused, no card lost, reshuffles leave the table alone', () => {
  const wins = [0, 0, 0, 0];
  let reshuffled = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const { moves } = run(newPlay(seed, 'Ann', seed % 3 === 0 ? 100 : 200));
    let g = newGame;
    for (const m of moves) {
      const why = refusal(g, m);
      if (why) throw new Error(`seed ${seed}: ${JSON.stringify(m)}: ${why}`);
      g = apply(g, m);
    }
    expect(g.phase).toBe('gameOver');
    expect(Math.max(...g.players.map(total))).toBe(total(g.players.find((p) => p.id === g.winner)!));
    wins[g.winner! - 1]!++;
    const end = piles({ seed, moves });
    expect(tally([...end.pile, ...end.aside, ...end.table])).toBe(tally(DECK));
    const lastRound = moves.slice(moves.findLastIndex((m) => m.type === 'nextRound') + 1).map(cardOf).filter((c) => c !== null);
    expect(end.table).toEqual(lastRound); // the cards dealt are the cards recorded
    if (moves.filter((m) => cardOf(m) !== null).length > 94) reshuffled++;
  }
  expect(reshuffled).toBeGreaterThan(20);
  for (const w of wins) expect(w).toBeGreaterThan(15); // every character can win, and so can you
}, 60_000); // a second or two alone; more on a busy machine

group('4. my turn', () => {
  test('my first card is dealt for me, then the game waits', () => {
    const play = run(newPlay(3, 'Ann', 200), (p) => yourCall(p));
    expect(yourCall(play)).toBe(true);
    expect(step(play)).toBe(play);
  });
  test('an action card waits for me to choose, and changes nothing until then', () => {
    let seed = 1;
    const deal = () => run(newPlay(seed, 'Ann', 200), (p) => p.asking !== null || replay(p.moves).round > 1);
    while (!deal().asking) seed++;
    const play = deal();
    expect(yourCall(play)).toBe(true);
    expect(flip(play)).toBe(play);
    expect(stay(play)).toBe(play);
    const to = takers(replay(play.moves), replay(play.moves).players[0]!, play.asking!)[0]!;
    const given = give(play, to);
    expect(given.asking).toBeNull();
    expect(given.moves.at(-1)).toMatchObject({ type: play.asking, player: PERSON, to });
  });
  test('I cannot stay or flip out of turn', () => {
    const play = run(newPlay(3, 'Ann', 200), (p) => currentPlayer(replay(p.moves))?.id === 2);
    expect(stay(play)).toBe(play);
  });
});

group('5. the characters', () => {
  const at = (...moves: Move[]) => replay([...newPlay(0, 'Ann', 200).moves, ...moves]);
  const num = (player: number, ...cards: number[]): Move[] => cards.map((card) => ({ type: 'number', player, card: card as NumberCard }));
  const sid = (g: ReturnType<typeof at>) => g.players[2]!;
  test('nerve decides close calls: the bold one flips where the careful one banks', () => {
    const g = at(...num(3, 12, 9));
    expect(wantsCard(g, sid(g), DECK, 0.55)).toBe(false);
    expect(wantsCard(g, sid(g), DECK, 1.9)).toBe(true);
  });
  test('only what is left in the pile counts, not its order', () => {
    const g = at(...num(3, 12, 9));
    expect(wantsCard(g, sid(g), [12, 9, 12, 1], 1)).toBe(false);
    expect(wantsCard(g, sid(g), [1, 2, 3, 12], 1)).toBe(wantsCard(g, sid(g), [12, 3, 2, 1], 1));
    expect(wantsCard(g, sid(g), [10, 11, 8], 1)).toBe(true);
  });
  test('a Second Chance is worth using', () => {
    const g = at({ type: 'secondChance', player: 3, to: 3 }, ...num(3, 12, 11, 10));
    expect(wantsCard(g, sid(g), DECK, 0.55)).toBe(true);
  });
  test('banks a winning total, and never stays on a losing one', () => {
    const g = at(...num(3, 12, 11, 10));
    const near = { ...g, players: g.players.map((p) => (p.id === 3 ? { ...p, banked: 170 } : p)) };
    expect(wantsCard(near, sid(near), [1, 2, 3], 1.9)).toBe(false);
    const beaten = { ...near, players: near.players.map((p) => (p.id === 2 ? { ...p, banked: 230, status: 'stayed' as const } : p)) };
    expect(wantsCard(beaten, sid(beaten), DECK, 0.55)).toBe(true);
  });
  test('gives nasty cards to rivals and always to someone allowed', () => {
    const g = at(...num(2, 5, 6, 7), ...num(3, 1, 2, 3), ...num(4, 9));
    expect(choose(g, sid(g), 'flip3')).toBe(2);
    expect(choose(g, sid(g), 'freeze')).not.toBe(3);
  });
});

test('no name typed', () => expect(replay(newPlay(1, ' ', 200).moves).players[0]!.name).toBe('Player 1'));
test('a name shared with a character does not stop the game', () => {
  expect(replay(newPlay(1, 'rex', 200).moves).players.map((p) => p.name)).toEqual(['rex', 'Clara', 'Sid', 'Rex 2']);
});
test('7. a saved game comes back, with a card still to give; a damaged one does not', () => {
  const play: Play = { ...newPlay(1, 'Ann', 200), asking: 'freeze' };
  expect(parsePlay(JSON.parse(JSON.stringify(play)))).toEqual(play);
  for (const bad of [null, {}, { ...play, moves: [] }, { ...play, moves: [{ type: 'start' }] }, { ...play, asking: 'x' }]) expect(parsePlay(bad)).toBeNull();
});
test('events read well', () => {
  const start = newPlay(0, 'Ann', 200).moves;
  const five: Move = { type: 'number', player: 1, card: 5 };
  expect(describe(start)).toBe('');
  expect(describe([...start, five])).toBe('Ann flips 5');
  expect(describe([...start, five, five])).toBe('Ann flips a second 5. Bust!');
  expect(describe([...start, five, { type: 'freeze', player: 2, to: 1 }])).toBe('Clara gives Ann a Freeze');
  expect(describe([...start, five, { type: 'stay', player: 1 }])).toBe('Ann stays with 5');
});
