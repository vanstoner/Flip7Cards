import { expect, test, type Page } from '@playwright/test';
import { replay } from '../src/engine/game';
import { flip, give, newPlay, nextRound, step, takers, yourCall, type Play } from '../src/engine/play';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const row = (page: Page, name: string) => page.getByRole('button', { name: new RegExp(`^${name}, `) });
const cards = async (page: Page, ...ns: number[]) => { for (const n of ns) await button(page, `Card ${n}`).click(); };

async function open(page: Page, mode = 'Score a game') {
  await page.goto('/');
  await button(page, mode).click();
}
async function start(page: Page, names: string[], target?: number) {
  await open(page);
  for (const n of names) {
    await page.getByLabel('Player name').fill(n);
    await page.getByLabel('Player name').press('Enter');
  }
  if (target) await page.getByRole('radio', { name: `${target} points` }).click();
  await button(page, 'Start game').click();
}

test.describe('setup', () => {
  test('type and return, keyboard stays, default names, duplicates refused, remove', async ({ page }) => {
    await open(page);
    await expect(page.getByText('Flip7Cards', { exact: true })).toBeVisible();
    await expect(page.getByRole('radio', { name: '200 points' })).toBeChecked();
    const name = page.getByLabel('Player name');
    await name.fill('Ann');
    await name.press('Enter');
    await expect(name).toBeFocused();
    await expect(name).toHaveValue('');
    await expect(button(page, 'Add 1 more to start')).toBeDisabled();
    await name.fill('ann');
    await name.press('Enter');
    await expect(page.getByText('ann is already playing')).toBeVisible();
    await name.fill('');
    await button(page, 'Add player').click();
    await expect(page.getByText('Player 2', { exact: true })).toBeVisible();
    await button(page, 'Remove Ann').click();
    await expect(button(page, 'Add 1 more to start')).toBeVisible();
    await button(page, 'Add Ann').click(); // remembered name
    await expect(button(page, 'Start game')).toBeEnabled();
  });

  test('a game in progress survives a reload', async ({ page }) => {
    await start(page, ['Ann', 'Bob'], 100);
    await cards(page, 5);
    await page.reload();
    await expect(page.getByText('First to 100')).toBeVisible();
    await expect(row(page, 'Ann')).toHaveAccessibleName(/round 5/);
  });
});

test.describe('seats and dealer', () => {
  const seats = (page: Page) => page.getByTestId(/^seat-/).evaluateAll((all) => all.map((e) => e.querySelector('[aria-label^="Move "]')!.getAttribute('aria-label')!.slice(5)));
  async function drag(page: Page, name: string, rows: number) {
    const box = (await page.getByLabel(`Move ${name}`, { exact: true }).boundingBox())!;
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y + rows * 60, { steps: 8 });
    await page.mouse.up();
  }

  test('drag to match the seats, choose who deals, undo both', async ({ page }) => {
    await open(page);
    for (const n of ['Ann', 'Bob', 'Cat', 'Dan']) {
      await page.getByLabel('Player name').fill(n);
      await page.getByLabel('Player name').press('Enter');
    }
    await expect(page.getByText(/Dan deals first, so Ann gets the first card/)).toBeVisible();
    await drag(page, 'Dan', -2);
    expect(await seats(page)).toEqual(['Ann', 'Dan', 'Bob', 'Cat']);
    await drag(page, 'Ann', 9); // past the end is the end
    expect(await seats(page)).toEqual(['Dan', 'Bob', 'Cat', 'Ann']);
    await page.getByRole('radio', { name: 'Bob deals first' }).click();
    await expect(page.getByText(/Bob deals first, so Cat gets the first card/)).toBeVisible();
    await button(page, 'Undo').click();
    await button(page, 'Undo').click();
    expect(await seats(page)).toEqual(['Ann', 'Dan', 'Bob', 'Cat']);
  });

  test('the deal passes down each round', async ({ page }) => {
    await open(page);
    for (const n of ['Ann', 'Bob', 'Cat']) {
      await page.getByLabel('Player name').fill(n);
      await page.getByLabel('Player name').press('Enter');
    }
    await page.getByRole('radio', { name: 'Ann deals first' }).click();
    await button(page, 'Start game').click();
    await expect(row(page, 'Ann')).toHaveAccessibleName(/dealer$/);
    await expect(button(page, 'Card for Bob')).toBeVisible();
    await cards(page, 1, 2, 3);
    for (let i = 0; i < 3; i++) await button(page, 'Stay').click();
    await expect(page.getByText('Bob deals next. First card to Cat.')).toBeVisible();
    await button(page, 'Next round').click();
    await expect(row(page, 'Bob')).toHaveAccessibleName(/dealer$/);
    await expect(button(page, 'Card for Cat')).toBeVisible();
  });
});

test.describe('table', () => {
  test('cards, modifiers, bust, stay, next round', async ({ page }) => {
    await start(page, ['Ann', 'Bob', 'Cat']);
    await cards(page, 12, 7, 3);
    await button(page, 'Times 2').click();
    await cards(page, 7);
    await expect(row(page, 'Bob')).toHaveAccessibleName('Bob, bust, round 0, total 0');
    await button(page, 'Plus 4').click(); // Cat
    await expect(button(page, 'Card for Ann')).toBeVisible(); // Bob is skipped
    await button(page, 'Stay').click();
    await expect(row(page, 'Ann')).toHaveAccessibleName('Ann, stayed, round 24, total 24');
    await button(page, 'Stay').click();
    await expect(page.getByText('Round 1 done')).toBeVisible();
    await button(page, 'Next round').click();
    await expect(button(page, 'Card for Bob')).toBeVisible();
    await expect(row(page, 'Cat')).toHaveAccessibleName('Cat, in, round 0, total 7');
  });

  test('freeze asks who; flip three stays on its target', async ({ page }) => {
    await start(page, ['Ann', 'Bob', 'Cat']);
    await cards(page, 1, 9);
    await button(page, 'Freeze card').click();
    await button(page, 'Give to Bob').click();
    await expect(row(page, 'Bob')).toHaveAccessibleName('Bob, frozen, round 9, total 9');
    await button(page, 'Flip Three card').click();
    await button(page, 'Give to Cat').click();
    await expect(page.getByText('Cat: flip 3 more')).toBeVisible();
    await expect(button(page, 'Stay')).toBeDisabled();
    await cards(page, 4, 5, 6);
    await expect(row(page, 'Cat')).toHaveAccessibleName('Cat, to play, round 15, total 0, dealer');
  });

  test('second chance saves one duplicate', async ({ page }) => {
    await start(page, ['Ann', 'Bob']);
    await row(page, 'Bob').click();
    await button(page, 'Second Chance card').click();
    await row(page, 'Bob').click();
    await cards(page, 8);
    await row(page, 'Bob').click();
    await cards(page, 8);
    await expect(row(page, 'Bob')).toHaveAccessibleName(/^Bob, in, round 8/);
  });

  test('auto next off keeps the player; Flip 7 ends the round; win and rematch', async ({ page }) => {
    await start(page, ['Ann', 'Bob'], 100);
    await page.getByRole('switch', { name: 'Auto next player' }).click();
    for (const n of [12, 11, 10, 9, 8, 7]) await cards(page, n);
    await button(page, 'Times 2').click();
    await cards(page, 6);
    await expect(page.getByText('Ann wins!')).toBeVisible();
    await expect(page.getByText('141 points in 1 round')).toBeVisible();
    await button(page, 'Rematch').click();
    await expect(row(page, 'Ann')).toHaveAccessibleName(/total 0, dealer$/);
    await button(page, 'Undo').click();
    await expect(page.getByText('Ann wins!')).toBeVisible();
  });

  test('undo goes all the way back to an empty setup', async ({ page }) => {
    await start(page, ['Ann', 'Bob'], 300);
    await cards(page, 5, 6, 5);
    await button(page, 'Stay').click();
    await button(page, 'Next round').click();
    await button(page, 'Undo').click();
    await expect(page.getByText('Round 1 done')).toBeVisible();
    await button(page, 'Undo').click();
    await button(page, 'Undo').click();
    await expect(row(page, 'Ann')).toHaveAccessibleName('Ann, to play, round 5, total 0');
    for (let i = 0; i < 6; i++) await button(page, 'Undo').click();
    await expect(button(page, 'Undo')).toBeDisabled();
    await expect(button(page, 'Add 2 more to start')).toBeVisible();
  });

  test('nothing falls off a small phone with a full table', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await start(page, ['Ann', 'Bob', 'Cat', 'Dan', 'Eve', 'Fay', 'Gus', 'Hal']);
    for (const name of ['Card 0', 'Card 6', 'Card 12', 'Times 2', 'Second Chance card', 'Stay', 'Undo']) await expect(button(page, name)).toBeInViewport({ ratio: 1 });
    await expect(row(page, 'Ann')).toBeInViewport({ ratio: 1 });
    await cards(page, 1, 2, 3, 4, 5, 6); // the table follows the turn
    await expect(row(page, 'Gus')).toBeInViewport({ ratio: 1 });
  });
});

test.describe('history and stats', () => {
  const win = async (page: Page) => { // Ann, with Auto next off: 6+7+8+9+10+11+12, doubled, +15
    await page.getByRole('switch', { name: 'Auto next player' }).click();
    await button(page, 'Times 2').click();
    await cards(page, 12, 11, 10, 9, 8, 7, 6);
    await expect(page.getByText('Ann wins!')).toBeVisible();
  };

  test('abort asks first, does not count, and undoes', async ({ page }) => {
    await start(page, ['Ann', 'Bob']);
    await cards(page, 5);
    await button(page, 'Abort game').click();
    await button(page, 'Keep playing').click();
    await expect(row(page, 'Ann')).toHaveAccessibleName(/round 5/);
    await button(page, 'Abort game').click();
    await button(page, 'Yes, abort').click();
    await expect(page.getByText(/aborted and not counted/)).toBeVisible();
    await button(page, 'Stats').click();
    await expect(page.getByText(/No finished games yet/)).toBeVisible();
    await button(page, 'Done').click();
    await button(page, 'Undo').click();
    await expect(row(page, 'Ann')).toHaveAccessibleName(/round 5/);
  });

  test('a finished game is kept through a reload; undoing the win takes it out', async ({ page }) => {
    await start(page, ['Ann', 'Bob'], 100);
    await win(page);
    await button(page, 'Undo').click();
    await cards(page, 6); // won again: still one game
    await button(page, 'New game').click();
    await page.reload();
    await button(page, 'Stats').click();
    await expect(page.getByLabel('Ann: won 1 of 1, highest bank 141, highest finish 141')).toBeVisible();
    await expect(page.getByLabel('Bob: won 0 of 1, highest bank 0, highest finish 0')).toBeVisible();
    await expect(page.getByText('Ann won')).toHaveCount(1);
    await button(page, 'Done').click();
    await button(page, 'Undo').click(); // back to the win
    await button(page, 'Undo').click(); // and before it
    await button(page, 'Abort game').click();
    await button(page, 'Yes, abort').click();
    await button(page, 'Stats').click();
    await expect(page.getByText(/No finished games yet/)).toBeVisible();
  });
});

test.describe('play', () => {
  /** Play on, never staying, until `until` or the end. */
  function run(play: Play, until: (p: Play) => boolean) {
    while (!until(play) && replay(play.moves).phase !== 'gameOver') {
      const g = replay(play.moves);
      play = g.phase === 'roundOver' ? nextRound(play) : !yourCall(play, g) ? step(play)
        : play.asking ? give(play, takers(g, g.players[0]!, play.asking)[0]!) : flip(play);
    }
    return play;
  }
  /** Open the app on a saved game. */
  const resume = async (page: Page, play: Play) => {
    await page.addInitScript((p) => {
      if (localStorage.getItem('flip7cards.play.v1')) return;
      localStorage.setItem('flip7cards.mode.v1', 'play');
      localStorage.setItem('flip7cards.play.v1', JSON.stringify({ me: 'Ann', target: 100, play: p }));
    }, play);
    await page.goto('/');
  };

  test('start, get a first card, play a round, no undo', async ({ page }) => {
    await page.clock.install();
    await open(page, 'Play the computer');
    await page.getByLabel('Your name').fill('Ann');
    await page.getByRole('radio', { name: '100 points' }).click();
    await button(page, 'Deal').click();
    await expect(page.getByText('First to 100')).toBeVisible();
    await expect(button(page, 'Undo')).toHaveCount(0);
    const over = page.getByText('Round 1 done');
    for (let i = 0; i < 150 && !(await over.isVisible()); i++) {
      if (await button(page, 'Give to Clara').isVisible()) await button(page, 'Give to Clara').click();
      else if (await page.getByRole('button', { name: /^Give to/ }).first().isVisible()) await page.getByRole('button', { name: /^Give to/ }).first().click();
      else if (await button(page, 'Stay').isEnabled()) await button(page, 'Stay').click();
      await page.clock.runFor(1000);
    }
    await expect(over).toBeVisible();
    for (const n of ['Clara', 'Sid', 'Rex']) await expect(row(page, n)).toHaveAccessibleName(/stayed|frozen|bust|flip 7/);
    await button(page, 'Next round').click();
    await expect(page.getByText('Round 2', { exact: true }).first()).toBeVisible();
  });

  test('a card to give away waits for me, through a reload', async ({ page }) => {
    let seed = 1;
    const deal = () => run(newPlay(seed, 'Ann', 100), (p) => p.asking !== null);
    while (!deal().asking) seed++;
    const play = deal();
    await resume(page, play);
    const choices = page.getByRole('button', { name: /^Give to/ });
    await expect(choices.first()).toBeVisible();
    const names = await choices.count();
    await page.reload();
    await expect(choices).toHaveCount(names);
    await choices.first().click();
    await expect(page.getByText(/^Ann (gives|takes)/)).toBeVisible();
  });

  test('a finished game counts, apart from scored games', async ({ page }) => {
    // One step short of the end, on a step that is not mine.
    let seed = 1;
    const last = (p: Play) => !yourCall(p) && replay(p.moves).phase === 'playing' && replay(step(p).moves).phase === 'gameOver';
    while (!last(run(newPlay(seed, 'Ann', 100), last))) seed++;
    const play = run(newPlay(seed, 'Ann', 100), last);
    await resume(page, play);
    await expect(page.getByText(/ wins!$/)).toBeVisible({ timeout: 5000 });
    await expect(button(page, 'Rematch')).toBeVisible();
    await button(page, 'Change name or target').click();
    await button(page, 'Stats').click();
    await expect(page.getByLabel(/^Ann: won [01] of 1/)).toBeVisible();
    await page.getByRole('tab', { name: 'Scored games' }).click();
    await expect(page.getByText(/No finished games yet/)).toBeVisible();
  });

  test('fits a small phone', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await resume(page, run(newPlay(3, 'Ann', 100), (p) => yourCall(p) && !p.asking));
    for (const name of ['Home', 'Abort game', 'Flip a card', 'Stay']) await expect(button(page, name)).toBeInViewport({ ratio: 1 });
    for (const n of ['Ann', 'Rex']) await expect(row(page, n)).toBeInViewport({ ratio: 1 });
  });

  test('each mode keeps its own game, and the app reopens in the last one', async ({ page }) => {
    await start(page, ['Ann', 'Bob']);
    await cards(page, 5);
    await button(page, 'Home').click();
    await expect(page.getByText('Game in progress: carry on')).toHaveCount(1);
    await button(page, 'Play the computer').click();
    await button(page, 'Deal').click();
    await page.reload();
    await expect(row(page, 'Clara')).toBeVisible();
    await button(page, 'Abort game').click();
    await button(page, 'Yes, abort').click();
    await expect(button(page, 'Deal')).toBeVisible();
    await button(page, 'Home').click();
    await button(page, 'Score a game').click();
    await expect(row(page, 'Ann')).toHaveAccessibleName(/round 5/);
  });
});

test.describe('voice', () => {
  // A stand-in for the browser's recogniser: window.say() delivers a phrase.
  const fake = (page: Page) => page.addInitScript(() => {
    class Recognition extends EventTarget {
      start() { (window as never as { mic: Recognition }).mic = this; this.dispatchEvent(new Event('start')); }
      stop() { this.dispatchEvent(new Event('end')); }
      abort() { this.dispatchEvent(new Event('end')); }
    }
    const w = window as never as Record<string, unknown>;
    w.SpeechRecognition = w.webkitSpeechRecognition = Recognition;
    w.say = (...heard: string[]) => {
      const result = Object.assign(heard.map((transcript) => ({ transcript, confidence: 1 })), { isFinal: true });
      (w.mic as Recognition).dispatchEvent(Object.assign(new Event('result'), { results: [result], resultIndex: 0 }));
    };
    Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: async () => ({ getTracks: () => [] }) } });
  });
  const say = (page: Page, ...heard: string[]) => page.evaluate((h) => (window as never as { say: (...x: string[]) => void }).say(...h), heard);

  test('phrases score, unclear ones change nothing, undo by voice', async ({ page }) => {
    await fake(page);
    await start(page, ['Ann', 'Sam']);
    await button(page, 'Start listening').click();
    await expect(button(page, 'Stop listening')).toBeVisible();
    await say(page, 'Sam seven plus four');
    await expect(row(page, 'Sam')).toHaveAccessibleName(/round 11/);
    await say(page, 'seven bananas');
    await expect(page.getByText(/Did not understand “bananas”/)).toBeVisible();
    await expect(row(page, 'Ann')).toHaveAccessibleName(/round 0/);
    await say(page, 'an mate', 'Ann ate'); // the second guess makes sense
    await expect(row(page, 'Ann')).toHaveAccessibleName(/round 8/);
    await say(page, 'undo');
    await expect(row(page, 'Ann')).toHaveAccessibleName(/round 0/);
    await button(page, 'Stop listening').click();
    await expect(button(page, 'Start listening')).toBeVisible();
  });

  test('table talk leaves no trace', async ({ page }) => {
    await fake(page);
    await start(page, ['Ann', 'Sam']);
    await button(page, 'Start listening').click();
    await say(page, 'pass the crisps', 'past the crisps');
    await say(page, 'I want to go');
    await expect(page.getByText(/Heard/)).toHaveCount(0);
    await expect(button(page, 'Card for Ann')).toBeVisible();
    await expect(button(page, 'Stop listening')).toBeVisible(); // still on
  });

  test('the mic goes off with the round and only a tap turns it on', async ({ page }) => {
    await fake(page);
    await start(page, ['Ann', 'Sam']);
    await button(page, 'Start listening').click();
    await say(page, 'Ann five');
    await say(page, 'Sam six');
    await say(page, 'stick');
    await say(page, 'stick');
    await expect(page.getByText('Round 1 done')).toBeVisible();
    await say(page, 'seven');
    await button(page, 'Undo').click(); // back into the round
    await expect(button(page, 'Start listening')).toBeVisible();
    await button(page, 'Stay').click();
    await button(page, 'Next round').click();
    await expect(button(page, 'Start listening')).toBeVisible();
    await say(page, 'seven');
    await expect(row(page, 'Sam')).toHaveAccessibleName(/round 0/);
    await button(page, 'Start listening').click();
    await say(page, 'Sam seven');
    await expect(row(page, 'Sam')).toHaveAccessibleName(/round 7/);
  });
});
