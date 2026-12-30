import { describe, expect, test } from 'vitest';
import { newGame, refusal, apply, replay, total, type Move, type NumberCard } from './game';
import { parseResults, resultOf, statsOf, trim, withoutLast, type Result } from './history';

const num = (player: number, ...cards: number[]): Move[] => cards.map((card) => ({ type: 'number', player, card: card as NumberCard }));
const stay = (player: number): Move => ({ type: 'stay', player });
const start: Move[] = [{ type: 'addPlayer', name: 'Ann' }, { type: 'addPlayer', name: 'Bob' }, { type: 'setTarget', target: 100 }, { type: 'start' }];
const round = (a: number[], b: number[], [x, y] = [1, 2]): Move[] => [...num(x!, ...a), stay(x!), ...num(y!, ...b), stay(y!)];
const win: Move[] = [...round([12, 11, 10], [5]), { type: 'nextRound' }, ...round([12, 11, 10, 9, 8, 7, 0], [9]).filter((m) => m.type !== 'stay')];
// Seven cards end the round at once, so Bob's nine is never played.
const game: Move[] = [...start, ...win.slice(0, -1)];

const result = (over: Partial<Result>): Result => ({ at: 1, mode: 'score', target: 200, rounds: 5, winner: 'Ann', players: [{ name: 'Ann', total: 210, best: 60 }, { name: 'Bob', total: 150, best: 80 }], ...over });

test('2, 3. a finished game gives its result; a bank is the best single round', () => {
  expect(resultOf(replay(game), 'score', 99)).toEqual({
    at: 99, mode: 'score', target: 100, rounds: 2, winner: 'Ann',
    players: [{ name: 'Ann', total: 105, best: 72 }, { name: 'Bob', total: 5, best: 5 }],
  });
});
test('1. an unfinished or aborted game gives none', () => {
  expect(resultOf(replay(game.slice(0, -1)), 'score', 1)).toBeNull();
  expect(resultOf(replay([...game.slice(0, -1), { type: 'newGame' }]), 'score', 1)).toBeNull();
});
test('2. a rematch starts its records again', () => {
  const g = replay([...game, { type: 'rematch' }]);
  expect(g.players.map((p) => p.bestBefore)).toEqual([0, 0]);
});

describe('stats', () => {
  test('3, 4. per name, whatever the capitals, as last typed', () => {
    const s = statsOf([
      result({}),
      result({ winner: 'BOB', players: [{ name: 'BOB', total: 230, best: 40 }, { name: 'Cat', total: 90, best: 30 }] }),
      result({ players: [{ name: 'Ann', total: 205, best: 90 }, { name: 'bob', total: 10, best: 10 }] }),
    ]);
    expect(s).toEqual([
      { name: 'Ann', games: 2, wins: 2, highestBank: 90, highestFinish: 210 },
      { name: 'bob', games: 3, wins: 1, highestBank: 80, highestFinish: 230 },
      { name: 'Cat', games: 1, wins: 0, highestBank: 30, highestFinish: 90 },
    ]);
  });
  test('5, 6. taking back a win removes the latest game of that mode only', () => {
    const list = [result({ at: 1 }), result({ at: 2 }), result({ at: 3, mode: 'play' })];
    expect(withoutLast(list, 'score').map((r) => r.at)).toEqual([1, 3]);
    expect(withoutLast([list[2]!], 'score')).toHaveLength(1);
  });
  test('damaged records are left out, sound ones kept', () => {
    expect(parseResults(JSON.stringify([result({}), { at: 1 }, null, result({ at: 5 })]))).toEqual([result({}), result({ at: 5 })]);
    expect(parseResults('{oops')).toEqual([]);
    expect(parseResults(null)).toEqual([]);
  });
});

describe('8. trimming old games', () => {
  const same = (moves: Move[]) => {
    const short = trim(moves);
    let g = newGame;
    for (const m of short) { expect(refusal(g, m), JSON.stringify(m)).toBeNull(); g = apply(g, m); }
    const view = (x: typeof g) => ({ ...x, nextId: 0, dealer: x.players.findIndex((p) => p.id === x.dealer), winner: x.players.findIndex((p) => p.id === x.winner), players: x.players.map((p) => ({ ...p, id: 0, total: total(p) })) });
    expect(view(g)).toEqual(view(replay(moves)));
    return short;
  };
  // Bob leaves, Cat joins on top: the ids no longer match the seats.
  const later: Move[] = [...game, { type: 'newGame' }, { type: 'removePlayer', player: 2 }, { type: 'addPlayer', name: 'Cat' }, { type: 'addPlayer', name: 'Dan' }, { type: 'movePlayer', player: 3, to: 0 }, { type: 'setDealer', player: 3 }, { type: 'start' }];
  test('the game in play is unchanged', () => {
    const short = same([...later, ...num(1, 4), { type: 'freeze', player: 4, to: 1 }, { type: 'secondChance', player: 3, to: 3 }, ...num(4, 6)]);
    expect(short).toHaveLength(3 + 3 + 4);
  });
  test('after a rematch, and back in setup with a new player', () => {
    same([...game, { type: 'rematch' }, ...num(2, 3)]);
    same([...later, ...num(1, 4), { type: 'newGame' }, { type: 'addPlayer', name: 'Eve' }, { type: 'movePlayer', player: 5, to: 1 }, { type: 'setDealer', player: 5 }]);
  });
  test('a first setup is left alone', () => expect(trim(start.slice(0, 2))).toEqual(start.slice(0, 2)));
});
