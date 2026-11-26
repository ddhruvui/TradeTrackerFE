import { api, choose, expect, openApp, stat, test } from './fixtures.js';

const terms = (page) => page.getByRole('group', { name: 'Show terms' });
const invested = (page) => page.locator('.section-head__invested');

test('T01 this week shows the signed total, its share of invested, count and margin', async ({ page }) => {
  await openApp(page);
  const week = stat(page, 'This week');
  await expect(week).toContainText('Fri, Nov 6 – Thu, Nov 12');
  await expect(week.locator('.stat__value')).toHaveText('+$253.25');
  await expect(week).toContainText('↑ 0.63%');
  await expect(week).toContainText('1 closed trade · $11.75 margin');
  await expect(stat(page, 'This month').locator('.stat__value')).toHaveText('+$528.65');
  await expect(stat(page, 'This year').locator('.stat__value')).toHaveText('+$607.47');
  await expect(stat(page, 'Overall')).toContainText('Since Jul 14, 2026');
  await expect(stat(page, 'Overall')).toContainText('5 closed trades · $97.85 margin');
});

test('T02 a period with no closed trades shows $0.00 in muted grey', async ({ page }) => {
  await openApp(page);
  await choose(terms(page), 'Long term');
  const week = stat(page, 'This week');
  await expect(week.locator('.stat__value')).toHaveText('$0.00');
  await expect(week.locator('.stat__value')).toHaveClass(/tone-flat/);
  await expect(week).toContainText('No closed trades');
  await expect(stat(page, 'This month').locator('.stat__value')).toHaveText('+$275.40');
});

test('T03 the term filter narrows totals and lists, and is remembered', async ({ page }) => {
  await openApp(page);
  await choose(terms(page), 'Mid term');
  await expect(page.getByText('Mid term · as of Monday, November 9, 2026')).toBeVisible();
  await expect(page.locator('.pos .ticker')).toHaveText(['AMD']);
  // The term narrows the trades, not the investment.
  await expect(invested(page)).toContainText('Invested $40,000.00');
  await page.reload();
  await expect(page.getByRole('radio', { name: 'Mid term' })).toBeChecked();
  await expect(page.locator('.pos .ticker')).toHaveText(['AMD']);
});

test('T04 the invested amount saves, and there is no fifth card', async ({ page, request }) => {
  await api.patch(request, '/investment', { amount: 0 });
  await openApp(page);
  await expect(page.locator('.stat')).toHaveCount(4);
  await invested(page).getByRole('button', { name: 'Set amount' }).click();
  const dialog = page.getByRole('dialog', { name: 'Invested amount' });
  await dialog.getByLabel('Invested').fill('40000');
  await dialog.getByRole('button', { name: 'Save amount' }).click();
  await expect(dialog).toBeHidden();
  await expect(invested(page)).toContainText('Invested $40,000.00');
  expect((await api.get(request, '/investment')).amount).toBe(40000);
  await expect(stat(page, 'This week')).toContainText('↑ 0.63%');
});

test('T05 a negative amount is flagged on its field and nothing is saved', async ({ page, request }) => {
  await openApp(page);
  await invested(page).getByRole('button', { name: 'Edit' }).click();
  const dialog = page.getByRole('dialog', { name: 'Invested amount' });
  const amount = dialog.getByLabel('Invested');
  await amount.fill('-5');
  await dialog.getByRole('button', { name: 'Save amount' }).click();
  await expect(dialog.getByText('Must be $0 or more.')).toBeVisible();
  await expect(amount).toBeFocused();
  await expect(amount).toHaveAttribute('aria-invalid', 'true');
  expect((await api.get(request, '/investment')).amount).toBe(40000);
});
