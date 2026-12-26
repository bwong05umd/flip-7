import { expect, test, type Page } from '@playwright/test';

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });

/** Fake timers let whole games run in seconds. The seed fixes the shuffle. */
async function start(page: Page, seed = 7, opponents = 3) {
  await page.clock.install();
  await page.goto(`/?seed=${seed}#/play`);
  await page.getByLabel('Your name').fill('Ben');
  await page.locator('form').getByText(String(opponents), { exact: true }).click();
  await button(page, 'Deal me in').click();
}

type Stop = 'turn' | 'result';

/** Advances time until it is the human's turn or a result shows, settling targets on the way. */
async function runUntil(page: Page, stop: Stop, onTurn: 'hit' | 'stay' = 'stay') {
  for (let i = 0; i < 400; i++) {
    if (await page.locator('dialog[open]').count()) return 'result';
    const target = page
      .getByRole('group', { name: /^Choose who gets/ })
      .getByRole('button')
      .first();
    if ((await target.count()) && (await target.isEnabled())) await target.click();
    const hit = button(page, /^Hit/);
    if ((await hit.count()) && (await hit.isEnabled())) {
      if (stop === 'turn') return 'turn';
      const stay = button(page, /^Stay/);
      await (onTurn === 'stay' && (await stay.isEnabled()) ? stay : hit).click();
    }
    await page.clock.runFor(600);
  }
  throw new Error(`Never reached ${stop}`);
}

test('setup offers 1 to 5 opponents, defaults to 3, and explains the rules', async ({ page }) => {
  await page.goto('/#/play');
  await expect(
    page.getByRole('group', { name: 'Computer opponents' }).getByRole('radio'),
  ).toHaveCount(5);
  await expect(page.getByRole('radio', { name: '3' })).toBeChecked();
  await button(page, 'Rules').click();
  await expect(page.getByRole('dialog', { name: 'How to play' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('typing H or S in the name field does not trigger the game', async ({ page }) => {
  await page.goto('/#/play');
  await page.getByLabel('Your name').pressSequentially('Shash');
  await expect(page.getByLabel('Your name')).toHaveValue('Shash');
});

test('keyboard hit draws one card and the odds match the visible counts', async ({ page }) => {
  await start(page);
  expect(await runUntil(page, 'turn')).toBe('turn');
  const deck = page.getByRole('group', { name: /^Deck: \d+ cards$/ });
  const before = Number((await deck.getAttribute('aria-label'))!.match(/\d+/)![0]);

  // A double press must not draw twice.
  await page.keyboard.press('h');
  await page.keyboard.press('h');
  await expect(deck).toHaveAttribute('aria-label', `Deck: ${before - 1} cards`);

  const meter = page.getByTestId('risk-meter');
  if (await meter.getAttribute('data-probability')) {
    const [p, bust, total] = await Promise.all(
      ['probability', 'bust-cards', 'total-cards'].map(async (k) =>
        Number(await meter.getAttribute(`data-${k}`)),
      ),
    );
    expect(total).toBe(before - 1);
    expect(p).toBeCloseTo(bust! / total!, 12);
  }
});

test('shortcuts do nothing while a dialog is open, and the game pauses', async ({ page }) => {
  await start(page);
  await runUntil(page, 'turn');
  const deck = page.locator('[aria-label^="Deck:"]');
  const before = await deck.getAttribute('aria-label');
  await button(page, 'Settings').click();
  await page.keyboard.press('h');
  await page.clock.runFor(5000);
  expect(await deck.getAttribute('aria-label')).toBe(before);
});

test('history opens, lists events and closes with Escape', async ({ page }) => {
  await start(page);
  await runUntil(page, 'turn');
  const panel = page.getByRole('complementary', { name: 'Game history' });
  if (!(await panel.count())) await button(page, 'History').click();
  await expect(panel).toContainText('Round 1 began');
  await expect(panel).toContainText(/drew/);
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
});

test('a round ends in a scoreboard and the next starts by itself', async ({ page }) => {
  await start(page);
  await runUntil(page, 'result');
  await expect(page.getByRole('dialog').getByRole('row')).toHaveCount(5);
  await page.clock.runFor(9500);
  await expect(page.getByTestId('round')).toHaveText('Round 2');
});

test('a whole game reaches a winner and can be played again', async ({ page }) => {
  await start(page, 11, 2);
  for (let round = 0; round < 40; round++) {
    await runUntil(page, 'result');
    if (await button(page, 'Play again').count()) break;
    await button(page, 'Next round').click();
  }
  await expect(page.getByRole('dialog')).toContainText(/wins?!/);
  await button(page, 'Play again').click();
  await expect(page.getByTestId('round')).toHaveText('Round 1');
  await expect(page.getByTestId('total-score')).toHaveText('0');
});

test('restart asks for confirmation; new game returns to setup', async ({ page }) => {
  await start(page);
  await button(page, 'Settings').click();
  await button(page, 'New game').click();
  await button(page, 'End this game?').click();
  await expect(button(page, 'Deal me in')).toBeVisible();
  await expect(page.getByLabel('Your name')).toHaveValue('Ben');
});

test('nothing overflows sideways, and controls stay in view', async ({ page }) => {
  await start(page, 7, 5);
  await runUntil(page, 'turn');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  await expect(button(page, /^Hit/)).toBeInViewport({ ratio: 1 });
  await expect(page.getByTestId('risk-meter')).toBeInViewport({ ratio: 1 });
});
