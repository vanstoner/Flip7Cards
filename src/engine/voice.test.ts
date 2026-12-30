import { describe, expect, test } from 'vitest';
import { replay, type Move } from './game';
import { interpret } from './voice';

const start = (...names: string[]): Move[] => [...names.map((name): Move => ({ type: 'addPlayer', name })), { type: 'start' }];
const game = replay(start('Ann', 'Sam', 'Player 2'));
const say = (text: string, g = game, current: number | null = 1) => {
  const h = interpret(text, g, current);
  if (h.kind !== 'moves') return h.kind === 'unclear' ? `? ${h.why}` : h.kind;
  return h.moves.map((m) => ('card' in m ? `${m.player}:${m.card}` : 'to' in m ? `${m.player}:${m.type}>${m.to}` : 'player' in m ? `${m.player}:${m.type}` : m.type)).join(' ');
};

describe('cards', () => {
  test.each([
    ['seven', '1:7'],
    ['Seven.', '1:7'],
    ['12', '1:12'],
    ['Sam seven', '2:7'],
    ['Sam gets a seven', '2:7'],
    ['seven, nine, plus four', '1:7 1:9 1:+4'],
    ['Ann 5 Sam 6', '1:5 2:6'],
    ['+10', '1:+10'],
    ['times two', '1:x2'], ['x2', '1:x2'], ['2x', '1:x2'], ['×2', '1:x2'], ['double', '1:x2'],
    ['zero', '1:0'],
  ])('%s', (text, want) => expect(say(text)).toBe(want));
  test.each([['to', '1:2'], ['for', '1:4'], ['ate', '1:8'], ['Sam won', '2:1'], ['plus for', '1:+4'], ['times to', '1:x2']])(
    'misheard: %s', (text, want) => expect(say(text)).toBe(want));
  test('joined digits are split, unless ambiguous', () => {
    expect(say('79')).toBe('1:7 1:9');
    expect(say('112')).toMatch(/^\?/);
    expect(say('15')).toMatch(/^\?/);
  });
  test('a name with a number in it', () => {
    expect(say('player two five')).toBe('3:5');
    expect(say('Player 2 12')).toBe('3:12');
  });
});

describe('actions', () => {
  const held = replay([...start('Ann', 'Sam', 'Bob'), { type: 'number', player: 1, card: 5 }, { type: 'secondChance', player: 2, to: 2 }]);
  test.each([
    ['stick', '1:stay'], ['Ann stays', '1:stay'], ['bank', '1:stay'],
    ['freeze Sam', '1:freeze>2'], ['Sam freeze', '1:freeze>2'], ['Bob freeze Sam', '3:freeze>2'],
    ['flip three Bob', '1:flip3>3'], ['flip 3 Bob', '1:flip3>3'], ['flip free Ann', '1:flip3>1'],
    ['second chance', '1:secondChance>1'],
    ['Sam second chance Bob', '2:secondChance>3'],
    ['undo', 'undo'],
  ])('%s', (text, want) => expect(say(text, held)).toBe(want));
  test('asks when the recipient is missing', () => {
    expect(say('freeze', held)).toBe('? Freeze who?');
    expect(say('Sam second chance', held)).toMatch(/who/);
  });
  test('the last player standing needs no name', () => {
    const last = replay([...start('Ann', 'Sam'), { type: 'number', player: 1, card: 5 }, { type: 'number', player: 2, card: 3 }, { type: 'stay', player: 1 }]);
    expect(say('freeze', last, 2)).toBe('2:freeze>2');
  });
  test('between rounds nothing is heard', () => {
    const over = replay([...start('Ann', 'Sam'), ...[1, 2].flatMap((p): Move[] => [{ type: 'number', player: p, card: 5 }, { type: 'stay', player: p }])]);
    for (const text of ['next round', 'seven', 'Sam seven']) expect(say(text, over, null)).toBe('ignored');
  });
});

describe('never guesses', () => {
  test.each(['I want to go for seven', 'seven bananas', 'Dave seven', 'plus five', 'undo seven', 'freeze the peas', 'double trouble'])('%s', (text) =>
    expect(say(text)).toMatch(/^\?/));
  test('a refused card refuses the whole phrase', () => {
    expect(say('seven seven nine')).toMatch(/out of this round/);
    expect(say('plus four plus four')).toMatch(/already has/);
  });
});

describe('table talk is ignored', () => {
  test.each([
    '', 'and the', 'Sam', 'whose turn is it', 'pass the crisps please', 'Sam is winning', 'Player 2 is winning',
    'I want to go', 'for free', 'and for the', 'Sam went to bed', 'oh', 'oh no', 'stay for tea', 'next round',
  ])('%s', (text) => expect(say(text)).toBe('ignored'));
  test('a clean command that is not allowed still says why', () => expect(say('stick')).toMatch(/needs a card/));
  test('oh before a card is only a sigh', () => expect(say('oh seven')).toBe('1:7'));
});
