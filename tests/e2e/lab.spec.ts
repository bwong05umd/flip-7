import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';

/** Plain names match exactly, so "Set" does not also find "Reset". */
const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: true });
const result = (page: Page) => page.getByTestId('result');
const level = (page: Page, name: string) =>
  page.locator('main').getByText(name, { exact: true }).first().click();
const quickText = async (page: Page, text: string) => {
  await page.getByLabel(/^Or type cards/).fill(text);
  await button(page, 'Set').click();
};
const tab = (page: Page, name: string) => page.getByRole('tab', { name }).click();

test('home: picking a hand updates the odds and opens the full derivation', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('home-result')).toContainText('20.9%');
  await button(page, '12').click();
  await expect(page.getByTestId('home-result')).toContainText('8.7%');
  await button(page, 'See every step for this hand').click();
  await expect(result(page)).toHaveAttribute('data-bust', '8/92');
});

test('learn: revealing cards moves K and N', async ({ page }) => {
  await page.goto('/#/learn');
  await expect(page.getByText('P(duplicate) = 19/91')).toBeVisible();
  await button(page, /^Reveal a match/).click();
  await expect(page.getByText('P(duplicate) = 18/90')).toBeVisible();
  await button(page, /^Reveal a non-match/).click();
  await expect(page.getByText('P(duplicate) = 18/89')).toBeVisible();
  await expect(page.getByTestId('marginal-total')).toContainText('=');
  await expect(page.getByTestId('marginal-total')).not.toContainText('≠');
});

test('analyzer: tapping cards, refusing impossible ones, undoing', async ({ page }) => {
  await page.goto('/#/analyzer');
  for (const card of ['3', '7', '12']) await button(page, new RegExp(`^Add ${card},`)).click();
  await expect(result(page)).toHaveAttribute('data-bust', '19/91');
  await expect(result(page)).toHaveAttribute('data-certainty', 'estimate');
  await expect(page.getByTestId('derivation')).toContainText('N = 94 − 3 = 91');

  await button(page, /^Add 12,/).click();
  await expect(page.getByRole('alert')).toContainText('already has a 12');
  await expect(result(page)).toHaveAttribute('data-bust', '19/91');

  await button(page, 'Remove 7 from You').click();
  await expect(result(page)).toHaveAttribute('data-bust', '13/92');
  await button(page, 'Undo').click();
  await expect(result(page)).toHaveAttribute('data-bust', '19/91');
});

test('analyzer: other hands, discards, a reshuffle and certainty', async ({ page }) => {
  await page.goto('/#/analyzer');
  await quickText(page, '3 7 12');
  await level(page, 'Table');
  await page
    .getByRole('region', { name: 'Player 2' })
    .getByRole('button', { name: 'Player 2' })
    .click();
  await quickText(page, '12, 5');
  await expect(result(page)).toHaveAttribute('data-bust', '18/89');
  await expect(page.getByTestId('ladder')).toContainText('19/91');

  await level(page, 'Full game');
  await button(page, 'Earlier rounds').click();
  await quickText(page, '12, 3, 3');
  await expect(result(page)).toHaveAttribute('data-bust', '15/86');
  await expect(result(page)).toHaveAttribute('data-certainty', 'conditional');

  await page.getByText('How complete is this record?').click();
  await page.getByLabel(/^Everything revealed/).check();
  await expect(result(page)).toHaveAttribute('data-certainty', 'exact');
  await button(page, 'Discards were reshuffled').click();
  await expect(result(page)).toHaveAttribute('data-bust', '18/89');

  await tab(page, 'Players');
  await page
    .getByTestId('players')
    .getByRole('row', { name: /Player 2/ })
    .getByRole('button')
    .click();
  await expect(result(page)).toContainText('Player 2’s next card');
});

test('analyzer: Second Chance and what-if stay separate from the record', async ({ page }) => {
  await page.goto('/#/analyzer');
  await quickText(page, '3 7 12');
  await tab(page, 'What if');
  await button(page, 'Someone else drew another 12').click();
  await expect(page.getByTestId('what-if')).toContainText('20.9%');
  await expect(page.getByTestId('what-if')).toContainText('20.0%');
  await button(page, 'Holding Second Chance').click();
  await expect(page.getByTestId('what-if')).toContainText('0.0%');
  await expect(result(page)).toHaveAttribute('data-bust', '19/91');
});

test('analyzer: event history shows the risk before a bust', async ({ page }) => {
  await page.goto('/#/analyzer');
  await level(page, 'Full game');
  await level(page, 'Every draw');
  const draw = async (who: string, card: string) => {
    await page.getByRole('group', { name: 'Who drew?' }).getByRole('button', { name: who }).click();
    await button(page, new RegExp(`^Add ${card},`)).click();
  };
  await draw('You', '12');
  await draw('Player 2', '12');
  await draw('You', '9');
  await draw('You', '12');
  await expect(page.getByTestId('events')).toContainText('Bust');
  // 10 twelves and 8 nines among 91 unseen cards.
  await expect(page.getByTestId('events')).toContainText('was 19.8%');
  await expect(page.getByTestId('no-draw')).toContainText('You busted');
  await level(page, 'Just before');
  await expect(result(page)).toHaveAttribute('data-bust', '18/91');

  // Correcting the last card undoes the bust.
  await button(page, 'Change card').click();
  await button(page, /^Add 5,/).click();
  await level(page, 'Just after');
  await expect(result(page)).toHaveAttribute('data-bust', '22/90');
});

test('analyzer: save, reload, export and import', async ({ page }) => {
  await page.goto('/#/analyzer');
  await quickText(page, '3 7 12');
  await button(page, 'Save').first().click();
  await page.getByLabel('Title').fill('Christmas');
  await button(page, 'Save in this browser').click();
  await page.reload();
  await button(page, 'Saved (1)').click();
  const download = page.waitForEvent('download');
  await button(page, 'Export').click();
  const json = await readFile(await (await download).path(), 'utf8');
  expect(JSON.parse(json).scenarios[0]).toMatchObject({
    title: 'Christmas',
    results: [{ fraction: '19/91' }, {}, {}],
  });

  await page
    .getByLabel('Scenario file')
    .setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(json) });
  await expect(page.getByRole('status')).toContainText('Imported 1');
  await button(page, 'Open').first().click();
  await expect(result(page)).toHaveAttribute('data-bust', '19/91');
});

test('experiment: uses the analyzed hand and agrees with it', async ({ page }) => {
  await page.goto('/#/analyzer');
  await quickText(page, '3 7 12');
  await button(page, 'Test this by experiment').click();
  await expect(page.getByRole('heading', { name: 'Your hand' })).toBeVisible();
  await button(page, '+100,000').click();
  await expect(page.getByTestId('stats')).toHaveAttribute('data-trials', '100000', {
    timeout: 15_000,
  });
  const total = Number((await page.getByTestId('observed-total').innerText()).replaceAll(',', ''));
  // Five standard errors, so chance alone practically never fails this.
  expect(Math.abs(total / 100_000 - 19 / 91)).toBeLessThan(5 * 0.00129);
});

test('a simulated game replays in the analyzer with the same odds', async ({ page }) => {
  await page.goto('/?seed=2#/play');
  await button(page, 'Deal me in').click();
  await expect(button(page, /^Hit/)).toBeEnabled({ timeout: 40_000 });
  const meter = page.getByTestId('risk-meter');
  const [k, n] = [
    await meter.getAttribute('data-bust-cards'),
    await meter.getAttribute('data-total-cards'),
  ];
  await page.getByText('How is this calculated?').click();
  await button(page, 'Replay this game in the Analyzer').click();
  await expect(result(page)).toHaveAttribute('data-bust', `${k}/${n}`);
  await expect(result(page)).toHaveAttribute('data-certainty', 'exact');
});

for (const path of ['', 'learn', 'analyzer', 'experiment', 'play']) {
  test(`no sideways overflow or errors: /${path}`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.goto(`/#/${path}`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    ).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });
}

test('no sideways overflow in the analyzer once it is full', async ({ page }) => {
  await page.goto('/#/analyzer');
  await quickText(page, '1 3 7 9 11 12');
  await level(page, 'Full game');
  for (const name of ['Derivation', 'Contributions', 'Information', 'Players', 'What if']) {
    await tab(page, name);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(overflow, name).toBeLessThanOrEqual(0);
  }
});
