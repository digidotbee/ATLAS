import { expect, test } from '@playwright/test';

test.use({ timezoneId: 'America/Los_Angeles' });

async function launch(page: import('@playwright/test').Page, length: 'One day or evening' | null) {
  await page.clock.setFixedTime(new Date('2030-06-10T12:00:00Z'));
  await page.route('https://fonts.googleapis.com/**', route => route.abort());
  await page.goto('./new');
  await page.getByRole('textbox', { name: 'Destination' }).fill('Doomsday Christmas');
  await page.getByRole('button', { name: 'Next →', exact: true }).click();
  await page.getByRole('button', { name: /^set for date decision$/i }).click();
  if (length) await page.getByRole('button', { name: length }).click();
  await page.getByRole('button', { name: /^Tuesday, June 18, 2030,/ }).click();
  await page.getByRole('button', { name: /^Saturday, June 22, 2030,/ }).click();
  await page.getByRole('button', { name: 'In 3 days' }).click();
  await page.getByRole('button', { name: 'Launch Venture' }).click();
  await expect(page).toHaveURL(/\/plan$/);
}

test('LAUNCH-03 a one day or evening Venture plans on one list, with no days to add', async ({ page }) => {
  await launch(page, 'One day or evening');
  await expect(page.locator('.board-cover')).not.toContainText('One day or evening');
  await expect(page.getByRole('region', { name: 'One day or evening' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Day 1/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Add a day' })).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Whole Venture' })).toHaveCount(0);
  await expect(page.getByText('Your ideas will follow the date you choose.')).toBeVisible();
  // PRD v0.48: the card shows the proposed dates; the cover keeps the time left to opt in (PRD v0.42).
  await expect(page.getByRole('img', { name: /^Venture card preview/ })).toHaveAccessibleName(/Tue, Jun 18 – Sat, Jun 22\. Pick your dates by/);
  const decide = page.getByRole('link', { name: 'Review dates', exact: true });
  await expect(page.locator('.board-cover')).toContainText('Remaining time to opt in: 3 days');
  await page.getByRole('button', { name: 'Something to do' }).click();
  await page.getByLabel('Your answer').fill('Carols');
  await page.getByRole('button', { name: 'Lock it in' }).click();
  await expect(page.getByRole('region', { name: 'One day or evening' })).toContainText('Carols');
  await decide.click();
  await expect(page).toHaveURL(/\/dates$/);
});

test('LAUNCH-03 without a length the board keeps its days', async ({ page }) => {
  await launch(page, null);
  await expect(page.getByRole('button', { name: /^Day 1/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add a day' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Whole Venture' })).toBeVisible();
});
