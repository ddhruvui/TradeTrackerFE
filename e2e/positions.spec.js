import { NOON, TODAY, api, expect, openApp, position, test } from './fixtures.js';

test('T13 lots group by ticker and side; buys and shorts stay apart', async ({ page, request }) => {
  await api.post(request, '/trades', {
    symbol: 'NVDA',
    side: 'short',
    term: 'short',
    quantity: 5,
    entryPrice: 190,
    entryDate: '2026-11-05',
  });
  await openApp(page);
  const buys = position(page, 'NVDA', 'buy');
  await expect(buys).toContainText('2 lots');
  await expect(buys.locator('.pos__shares')).toContainText('85');
  await expect(buys.locator('.pos__avg')).toHaveText('$187.98');
  await expect(position(page, 'NVDA', 'short')).toContainText('1 lot');
});

test('T14 expanding a position shows its lots in the same columns, and stays expanded', async ({ page }) => {
  await openApp(page);
  const nvda = position(page, 'NVDA');
  await nvda.getByRole('button', { name: 'Show NVDA lots' }).click();
  const lots = page.getByRole('rowgroup', { name: 'NVDA lots' }).locator('.lot');
  await expect(lots).toHaveCount(2);
  await expect(lots.nth(0)).toContainText('Lot · Nov 6');
  await expect(lots.nth(1)).toContainText('Lot · Nov 2');
  await expect(lots.nth(1)).toContainText('$14.92');
  // The lot's Shares cell ends where the position's does.
  const positionShares = await nvda.locator('.pos__shares').boundingBox();
  const lotShares = await lots.nth(1).locator('.cell').nth(3).boundingBox();
  expect(Math.abs(positionShares.x + positionShares.width - (lotShares.x + lotShares.width))).toBeLessThan(1);

  await page.reload();
  await expect(page.getByRole('rowgroup', { name: 'NVDA lots' }).locator('.lot')).toHaveCount(2);
});

test('T15 NVDA: margin to date, break-even and exit price follow the rules', async ({ page }) => {
  await openApp(page);
  const nvda = position(page, 'NVDA');
  await expect(nvda.locator('.pos__margin')).toHaveText('$18.12');
  await expect(nvda.locator('.pos__be')).toHaveText('$188.19');
  // Exit price: break-even ± round(break-even ÷ 160 × 3): up for a buy, down for a short.
  await expect(page.getByRole('columnheader', { name: 'Exit price' })).toBeVisible();
  await expect(nvda.locator('.pos__exit')).toHaveText('$191.72');
  const snow = position(page, 'SNOW', 'short');
  await expect(snow.locator('.pos__be')).toHaveText('$246.56');
  await expect(snow.locator('.pos__exit')).toHaveText('$241.94');
});

test('T15c last price shows next to break-even, or a dash without one', async ({ page }) => {
  await page.route('**/api/prices', (route) =>
    route.fulfill({ json: { uploadedAt: '2026-11-09T12:00:00.000Z', prices: { NVDA: 192.77, SNOW: 240 } } }),
  );
  await openApp(page);
  const nvda = position(page, 'NVDA');
  await expect(page.getByRole('columnheader', { name: 'Last price' })).toBeVisible();
  await expect(nvda.locator('.pos__last')).toHaveText('$192.77');
  await expect(position(page, 'SNOW', 'short').locator('.pos__last')).toHaveText('$240.00');
  await expect(position(page, 'PLTR').locator('.pos__last')).toHaveText('–');
});

test('T15e Avg works out the average cost after adding shares at the last price', async ({ page }) => {
  await page.route('**/api/prices', (route) =>
    route.fulfill({ json: { uploadedAt: '2026-11-09T12:00:00.000Z', prices: { NVDA: 192.77 } } }),
  );
  await openApp(page);
  await position(page, 'NVDA').getByRole('button', { name: 'Avg NVDA', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Average NVDA' });
  await expect(dialog).toContainText('85 shares · break-even $188.19 · last price $192.77');
  await expect(dialog.getByLabel('Shares to add')).toBeFocused();
  await dialog.getByLabel('Shares to add').fill('15');
  const box = dialog.getByRole('region', { name: 'Average after adding shares' });
  // 15 × $192.77; (85 × $188.19 + $2,891.55) ÷ 100 = $188.877 → $188.88.
  await expect(box).toContainText('Price of 15 shares (15 × $192.77)$2,891.55');
  await expect(box).toContainText('Shares after100');
  await expect(box).toContainText('Average cost per share$188.88');
  await dialog.getByLabel('Shares to add').fill('0');
  await expect(dialog).toContainText('Enter a number of shares above 0.');
  await dialog.getByRole('button', { name: 'Close', exact: true }).last().click();
  await expect(dialog).toBeHidden();

  // No last price for PLTR: nothing to average with.
  await position(page, 'PLTR').getByRole('button', { name: 'Avg PLTR', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Average PLTR' })).toContainText('no last price for PLTR');
});

test('T15d last prices are read again every 10 minutes, without reloading the page', async ({ page }) => {
  await page.clock.install({ time: NOON(TODAY) });
  let upload = { uploadedAt: '2026-11-09T11:50:00.000Z', prices: { NVDA: 190 } };
  let reads = 0;
  await page.route('**/api/prices', (route) => {
    reads += 1;
    return route.fulfill({ json: upload });
  });
  await openApp(page);
  const last = position(page, 'NVDA').locator('.pos__last');
  const stamp = page.locator('.section-head__stamp time');
  await expect(last).toContainText('$190.00');
  await expect(stamp).toHaveText('today, 11:50 AM');

  // A new upload lands; nothing changes until the 10 minutes are up.
  upload = { uploadedAt: '2026-11-09T12:00:00.000Z', prices: { NVDA: 192.77 } };
  const readsBefore = reads;
  await page.clock.runFor('09:58');
  expect(reads).toBe(readsBefore);
  await expect(last).toContainText('$190.00');
  await page.clock.runFor('00:02');
  await expect(last).toContainText('$192.77');
  await expect(stamp).toHaveText('today, 12:00 PM');
  expect(reads).toBe(readsBefore + 1);
});

test('T15b an open position’s ticker opens Google Finance in a new tab', async ({ page }) => {
  await openApp(page);
  const link = position(page, 'NVDA').getByRole('link', { name: 'NVDA on Google Finance (opens in a new tab)' });
  await expect(link).toHaveAttribute('href', 'https://www.google.com/finance/quote/NVDA:NASDAQ');
  await expect(link).toHaveAttribute('target', '_blank');
  await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
});

test('T16 sorting moves whole positions', async ({ page }) => {
  await openApp(page);
  const tickers = page.locator('.pos .ticker');
  await expect(tickers).toHaveText(['AMD', 'MSFT', 'NVDA', 'PLTR', 'SNOW']);
  await page.getByRole('button', { name: 'Position' }).click();
  await expect(tickers).toHaveText(['SNOW', 'PLTR', 'NVDA', 'MSFT', 'AMD']);
  await page.getByRole('button', { name: 'Avg entry' }).click(); // newest entry first
  await expect(tickers).toHaveText(['NVDA', 'SNOW', 'PLTR', 'AMD', 'MSFT']);
});

test('T17 keyboard: chevron, ticker link, Avg and Sell are reachable with a visible focus ring', async ({ page }) => {
  await openApp(page);
  const nvda = position(page, 'NVDA');
  await nvda.getByRole('button', { name: 'Show NVDA lots' }).focus();
  await page.keyboard.press('Tab');
  await expect(nvda.getByRole('link', { name: /^NVDA on Google Finance/ })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(nvda.getByRole('button', { name: 'Avg NVDA', exact: true })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(nvda.getByRole('button', { name: 'Sell NVDA', exact: true })).toBeFocused();
  expect(await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle)).toBe('solid');
});
