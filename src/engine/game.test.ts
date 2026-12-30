import { describe, expect, test } from 'vitest';
import { apply, currentPlayer, dealerOf, newGame, refusal, replay, roundScore, total, type Game, type Move, type NumberCard, type Target } from './game';

const [A, B, C] = [1, 2, 3];
const setup = (names = ['Ann', 'Bob', 'Cat'], target: Target = 200): Move[] => [
  ...names.map((name): Move => ({ type: 'addPlayer', name })),
  { type: 'setTarget', target },
  { type: 'start' },
];
const num = (player: number, ...cards: number[]): Move[] => cards.map((card) => ({ type: 'number', player, card: card as NumberCard }));
const stay = (player: number): Move => ({ type: 'stay', player });
const player = (g: Game, id: number) => g.players.find((p) => p.id === id)!;
/** Fold, failing the test if any move is refused. */
const play = (...moves: Move[]) =>
  moves.reduce((g, m) => {
    expect(refusal(g, m), JSON.stringify(m)).toBeNull();
    return apply(g, m);
  }, newGame);

describe('1. round score', () => {
  const score = (numbers: number[], modifiers: string[] = []) =>
    roundScore({ numbers: numbers as NumberCard[], modifiers: modifiers as never, status: 'stayed' });
  test('the rulebook examples', () => {
    expect(score([3, 11, 5, 7, 10])).toBe(36);
    expect(score([3, 11, 5, 7, 10], ['x2'])).toBe(72);
    expect(score([3, 11, 5, 7, 10], ['+10'])).toBe(46);
    expect(score([3, 11, 5, 7, 10, 9, 4])).toBe(64);
    expect(score([11, 5, 12], ['+4'])).toBe(32);
  });
  test('x2 doubles numbers only, whatever the order', () => {
    expect(score([10], ['+4', 'x2'])).toBe(24);
    expect(score([10], ['x2', '+4'])).toBe(24);
    expect(score([], ['x2'])).toBe(0);
    expect(score([0, 1, 2, 3, 4, 5, 6], ['x2', '+2'])).toBe(59);
  });
});

test('2. a second copy busts: 0 and inactive, and modifiers are lost too', () => {
  const g = play(...setup(), { type: 'modifier', player: A, card: '+10' }, ...num(A, 7, 7));
  expect(player(g, A)).toMatchObject({ status: 'bust', bustOn: 7 });
  expect(total(player(g, A))).toBe(0);
  expect(refusal(g, num(A, 3)[0]!)).toMatch(/out of this round/);
});

describe('3. stay and freeze submit the score', () => {
  test('stay', () => {
    const g = play(...setup(), ...num(A, 9), stay(A));
    expect(total(player(g, A))).toBe(9);
    expect(player(g, A).status).toBe('stayed');
  });
  test('stay needs a card; a modifier is enough', () => {
    expect(refusal(play(...setup()), stay(A))).toMatch(/needs a card/);
    expect(total(player(play(...setup(), { type: 'modifier', player: A, card: '+6' }, stay(A)), A))).toBe(6);
  });
  test('freeze banks the target, not the player who drew it', () => {
    const g = play(...setup(), ...num(A, 4), ...num(B, 12), { type: 'freeze', player: C, to: B });
    expect(player(g, B).status).toBe('frozen');
    expect(total(player(g, B))).toBe(12);
    expect(player(g, C).status).toBe('active');
    expect(currentPlayer(g)?.id).toBe(A);
  });
  test('a player out of the round cannot be targeted', () => {
    const g = play(...setup(), ...num(A, 4), stay(A));
    expect(refusal(g, { type: 'freeze', player: B, to: A })).not.toBeNull();
  });
});

describe('4. Second Chance', () => {
  const chance = (p: number, to: number | null): Move => ({ type: 'secondChance', player: p, to });
  test('absorbs one duplicate, then the next one busts', () => {
    const saved = play(...setup(), chance(A, A), ...num(A, 8, 8));
    expect(player(saved, A)).toMatchObject({ status: 'active', numbers: [8], secondChance: false });
    expect(player(apply(saved, num(A, 8)[0]!), A).status).toBe('bust');
  });
  test('a spare goes to another active player, or nowhere if nobody can take it', () => {
    const g = play(...setup(), chance(A, A));
    expect(refusal(g, chance(A, A))).not.toBeNull();
    expect(refusal(g, chance(A, null))).not.toBeNull();
    const given = apply(g, chance(A, B));
    expect(player(given, B).secondChance).toBe(true);
    const full = apply(given, chance(C, C));
    expect(refusal(full, chance(A, null))).toBeNull();
  });
  test('is not kept for the next round', () => {
    const g = play(...setup(['Ann', 'Bob']), chance(A, A), stay(A), ...num(B, 1, 1), { type: 'nextRound' });
    expect(player(g, A).secondChance).toBe(false);
  });
});

describe('5. Flip Three', () => {
  const flip3 = (p: number, to: number): Move => ({ type: 'flip3', player: p, to });
  test('holds the turn on the target for three cards, then passes on from the drawer', () => {
    let g = play(...setup(), flip3(A, C));
    expect(currentPlayer(g)?.id).toBe(C);
    expect(refusal(g, num(B, 1)[0]!)).toMatch(/Flip Three/);
    expect(refusal(g, stay(C))).toMatch(/3 more/);
    g = [...num(C, 1, 2), { type: 'modifier', player: C, card: '+2' } as Move].reduce(apply, g);
    expect(g.flip3).toBeNull();
    expect(currentPlayer(g)?.id).toBe(B);
  });
  test('stops on a bust and drops what was waiting', () => {
    const g = play(...setup(), ...num(C, 5), flip3(A, C), { type: 'freeze', player: C, to: B }, ...num(C, 5));
    expect(player(g, C).status).toBe('bust');
    expect(player(g, B).status).toBe('active');
    expect(g.flip3).toBeNull();
  });
  test('a freeze revealed meanwhile waits for the third card', () => {
    const before = play(...setup(), flip3(A, C), { type: 'freeze', player: C, to: C }, ...num(C, 5));
    expect(player(before, C).status).toBe('active');
    const after = apply(before, num(C, 6)[0]!);
    expect(player(after, C)).toMatchObject({ status: 'frozen' });
    expect(total(player(after, C))).toBe(11);
  });
  test('a nested Flip Three runs next and carries later actions with it', () => {
    const g = play(...setup(), flip3(A, B), flip3(B, C), { type: 'freeze', player: B, to: A }, ...num(B, 5));
    expect(g.flip3).toMatchObject({ player: C, left: 3 });
    expect(player(g, A).status).toBe('active');
    const done = num(C, 1, 2, 3).reduce(apply, g);
    expect(player(done, A).status).toBe('frozen');
    expect(currentPlayer(done)?.id).toBe(B);
  });
  test("a bust drops only the bust player's own actions", () => {
    const g = play(...setup(), ...num(C, 5), flip3(A, B), flip3(B, C), { type: 'freeze', player: B, to: A }, ...num(B, 9), ...num(C, 5));
    expect(player(g, C).status).toBe('bust');
    expect(player(g, A).status).toBe('frozen');
  });
  test('a waiting action whose target has gone is skipped', () => {
    const g = play(...setup(), flip3(A, B), flip3(B, B), { type: 'freeze', player: B, to: B }, ...num(B, 5), ...num(B, 5));
    expect(player(g, B).status).toBe('bust');
    expect(g.phase).toBe('playing');
  });
  test('Second Chance works inside it', () => {
    const g = play(...setup(), ...num(B, 5), flip3(A, B), { type: 'secondChance', player: B, to: B }, ...num(B, 5, 6));
    expect(player(g, B)).toMatchObject({ status: 'active', numbers: [5, 6], secondChance: false });
    expect(g.flip3).toBeNull();
  });
});

test('6. seven different numbers ends the round; others bank what they have', () => {
  const g = play(...setup(), ...num(B, 12), ...num(C, 3, 3), ...num(A, 0, 1, 2, 3, 4, 5, 6));
  expect(g.phase).toBe('roundOver');
  expect(g.players.map(total)).toEqual([36, 12, 0]);
});

test('7. turns skip players who are out, and the first player rotates', () => {
  let g = play(...setup(), ...num(A, 1), ...num(B, 2), stay(A));
  expect(currentPlayer(g)?.id).toBe(B);
  g = [stay(B), ...num(C, 4), stay(C)].reduce(apply, g);
  expect(g.phase).toBe('roundOver');
  g = apply(g, { type: 'nextRound' });
  expect(currentPlayer(g)?.id).toBe(B);
  expect(g.players.map((p) => p.banked)).toEqual([1, 2, 4]);
});

describe('8, 9. the end of the game', () => {
  const round = (a: number[], b: number[]): Move[] => [...num(A, ...a), stay(A), ...num(B, ...b), stay(B)];
  const big = [12, 11, 10, 9, 8, 7]; // 57
  test.each([[100, 2], [200, 4], [300, 6]] as const)('target %i', (target, rounds) => {
    const moves = setup(['Ann', 'Bob'], target);
    for (let i = 1; i < rounds; i++) moves.push(...round(big, [1]), { type: 'nextRound' });
    expect(play(...moves).phase).toBe('playing');
    const g = play(...moves, ...round(big, [1]));
    expect(g).toMatchObject({ phase: 'gameOver', winner: A });
    const again = apply(g, { type: 'rematch' });
    expect(again).toMatchObject({ phase: 'playing', round: 1, target });
    expect(again.players.map(total)).toEqual([0, 0]);
  });
  test('a tie at the target plays on until someone leads', () => {
    const tied = play(...setup(['Ann', 'Bob'], 100), ...round(big, big), { type: 'nextRound' }, ...round(big, big));
    expect(tied).toMatchObject({ phase: 'roundOver', winner: null });
    const g = [{ type: 'nextRound' } as Move, ...round([1], [2])].reduce(apply, tied);
    expect(g).toMatchObject({ phase: 'gameOver', winner: B });
  });
});

test('10. every move undoes, one at a time, back to the start', () => {
  const moves: Move[] = [
    ...setup(['Ann', 'Bob']),
    ...num(A, 5), { type: 'secondChance', player: B, to: B }, { type: 'flip3', player: A, to: B },
    ...num(B, 1, 1, 2), ...num(B, 9), stay(A), stay(B), { type: 'nextRound' }, ...num(B, 3, 3),
  ];
  const states = [newGame];
  for (const m of moves) states.push(apply(states.at(-1)!, m));
  for (let n = moves.length; n >= 0; n--) expect(replay(moves.slice(0, n))).toEqual(states[n]);
  expect(new Set(states).size).toBe(states.length); // none was refused
});

test('setup: names are trimmed and unique, players can go, and two are needed', () => {
  expect(refusal(play({ type: 'addPlayer', name: ' Ann ' }), { type: 'addPlayer', name: 'ann' })).toMatch(/already/);
  expect(refusal(newGame, { type: 'addPlayer', name: '  ' })).not.toBeNull();
  const g = play({ type: 'addPlayer', name: 'Ann' }, { type: 'addPlayer', name: 'Bob' }, { type: 'removePlayer', player: A });
  expect(refusal(g, { type: 'start' })).toMatch(/at least 2/);
  expect(player(apply(g, { type: 'addPlayer', name: 'Cat' }), C).name).toBe('Cat');
});

test('new game goes back to setup with the same players, and undoes', () => {
  const moves: Move[] = [...setup(['Ann', 'Bob'], 100), ...num(A, 5)];
  const g = play(...moves, { type: 'newGame' });
  expect(g).toMatchObject({ phase: 'setup', target: 100, round: 0 });
  expect(g.players.map((p) => [p.name, p.numbers])).toEqual([['Ann', []], ['Bob', []]]);
  expect(apply(g, { type: 'addPlayer', name: 'Cat' }).players).toHaveLength(3);
});

describe('seats and dealer', () => {
  const add = (...names: string[]): Move[] => names.map((name) => ({ type: 'addPlayer', name }));
  const names = (g: Game) => g.players.map((p) => p.name).join(' ');
  const everyoneStays = (g: Game) => {
    while (g.phase === 'playing') {
      const p = currentPlayer(g)!;
      g = [...num(p.id, 1), stay(p.id)].reduce(apply, g);
    }
    return g;
  };
  test('a player moves up, down and back again', () => {
    const base = add('Ann', 'Bob', 'Cat', 'Dan');
    expect(names(play(...base, { type: 'movePlayer', player: 4, to: 0 }))).toBe('Dan Ann Bob Cat');
    expect(names(play(...base, { type: 'movePlayer', player: 1, to: 2 }))).toBe('Bob Cat Ann Dan');
    expect(names(replay([...base, { type: 'movePlayer', player: 1, to: 2 } as Move].slice(0, -1)))).toBe('Ann Bob Cat Dan');
  });
  test('only to another place in the list, and only in setup', () => {
    const g = play(...add('Ann', 'Bob'));
    for (const to of [0, 2, -1, 0.5]) expect(refusal(g, { type: 'movePlayer', player: A, to }), String(to)).not.toBeNull();
    const started = apply(g, { type: 'start' });
    expect(refusal(started, { type: 'movePlayer', player: A, to: 1 })).not.toBeNull();
    expect(refusal(started, { type: 'setDealer', player: A })).not.toBeNull();
  });
  test('the last player deals unless one is chosen; removing the dealer forgets the choice', () => {
    expect(dealerOf(play(...add('Ann', 'Bob', 'Cat')))?.id).toBe(C);
    const chosen = play(...add('Ann', 'Bob', 'Cat'), { type: 'setDealer', player: A });
    expect(dealerOf(chosen)?.id).toBe(A);
    expect(dealerOf(apply(chosen, { type: 'movePlayer', player: A, to: 2 }))?.id).toBe(A);
    expect(dealerOf(apply(chosen, { type: 'removePlayer', player: A }))?.id).toBe(C);
  });
  test('the player below the dealer starts, and the deal moves down each round', () => {
    let g = play(...add('Ann', 'Bob', 'Cat'), { type: 'setDealer', player: B }, { type: 'start' });
    const seen: number[][] = [];
    for (let i = 0; i < 4; i++) {
      seen.push([g.dealer!, currentPlayer(g)!.id]);
      g = apply(everyoneStays(g), { type: 'nextRound' });
    }
    expect(seen).toEqual([[B, C], [C, A], [A, B], [B, C]]);
  });
  test('the deal moves on into a rematch', () => {
    const win = [...num(A, 12, 11, 10, 9, 8, 7), { type: 'modifier', player: A, card: 'x2' } as Move, stay(A), ...num(B, 1), stay(B)];
    const g = play(...add('Ann', 'Bob'), { type: 'setTarget', target: 100 }, { type: 'start' }, ...win, { type: 'rematch' });
    expect(g.dealer).toBe(A);
    expect(currentPlayer(g)?.id).toBe(B);
  });
});
