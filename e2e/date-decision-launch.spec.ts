import { expect, test } from '@playwright/test';

test.use({ timezoneId: 'America/Los_Angeles' });

test('LAUNCH-03 a Planner proposes dates with a length, sets Opt in by, and plans while the Date Decision is open', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2030-06-10T12:00:00Z'));
  await page.route('https://fonts.googleapis.com/**', route => route.abort());
  await page.goto('./');
  await page.getByRole('link', { name: 'Start a Venture' }).click();
  await page.getByRole('textbox', { name: 'Destination' }).fill('Lakeside picnic');
  const next = page.getByRole('button', { name: 'Next →', exact: true });
  await next.click();
  await page.getByRole('button', { name: /^set for date decision$/i }).click();
  // LAUNCH-03: an optional length, then proposed dates with a struck day.
  await page.getByRole('button', { name: 'Nights', exact: true }).click();
  await page.getByRole('spinbutton', { name: 'Number of nights' }).fill('2');
  await page.getByRole('button', { name: /^Saturday, June 15, 2030,/ }).click();
  await page.getByRole('button', { name: /^Saturday, June 22, 2030,/ }).click();
  await page.getByRole('button', { name: /^Tuesday, June 18, 2030,/ }).click();
  await expect(page.getByRole('button', { name: 'Tuesday, June 18, 2030, struck out' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Proposed date ranges' }).getByRole('listitem')).toHaveCount(2);
  await page.getByRole('button', { name: 'In 24 hours' }).click();
  const cutoff = page.getByLabel(/^Opt in by/);
  await expect(cutoff).toHaveValue('2030-06-11T05:00');
  await page.getByRole('button', { name: 'In 3 days' }).click();
  await expect(cutoff).toHaveValue('2030-06-13T05:00');
  await cutoff.fill('2030-06-13T18:30');
  await expect(page.getByText('Step 2 of 2')).toBeVisible();
  await page.getByRole('button', { name: 'Launch Venture' }).click();
  await expect(page).toHaveURL(/\/ventures\/[^/]+\/plan$/);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Lakeside picnic' })).toBeVisible();
  // PRD v0.42: the cover counts down to Opt in by (Jun 13, 6:30 PM in Los Angeles).
  await expect(page.locator('.board-cover')).toContainText('Remaining time to opt in: 3 days, 13 hours');
  // PRD v0.48: the card shows the dates, so the cover repeats neither them nor the length.
  await expect(page.getByRole('img', { name: /^Venture card preview/ })).toHaveAccessibleName(/Sat, Jun 15 – Mon, Jun 17, \+1 more\. Pick your dates by Thu, Jun 13/);
  await expect(page.locator('.board-cover')).not.toContainText('2 nights');
  await expect(page.getByRole('link', { name: /^Decide which dates/ })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Review dates', exact: true })).toBeVisible();
  // A headcount the Planner hasn't set isn't shown (Dot, December 17, 2026).
  await expect(page.locator('.board-cover')).not.toContainText('people');
  // LAUNCH-04: the headcount is optional and collapsed on the board.
  await page.getByRole('button', { name: 'Add adults and children' }).click();
  // PRD v0.69: it starts at one adult and no children.
  await expect(page.getByRole('spinbutton', { name: 'Adults', exact: true })).toHaveValue('1');
  await expect(page.getByRole('spinbutton', { name: 'Children', exact: true })).toHaveValue('0');
  await page.getByRole('spinbutton', { name: 'Adults', exact: true }).fill('3');
  await expect(page.locator('.board-cover')).toContainText('3 people');
  await page.getByRole('button', { name: 'Something to do' }).click();
  await page.getByLabel('Your answer').fill('Frisbee');
  await page.getByRole('button', { name: 'Lock it in' }).click();
  await expect(page.getByRole('region', { name: 'Day 1' })).toContainText('Frisbee');
  await page.getByRole('link', { name: 'Review dates' }).click();
  await expect(page).toHaveURL(/\/dates$/);
  // A 2-night proposal opens the date picker on a range (Single day / evening unchecked).
  await expect(page.getByRole('checkbox', { name: 'Single day / evening' })).not.toBeChecked();
  await page.getByRole('button', { name: 'Select June 15, 2030' }).click();
  await page.getByRole('button', { name: 'Select June 17, 2030' }).click();
  await page.getByRole('button', { name: 'Use these dates' }).click();
  await page.getByRole('link', { name: 'Back to Plan Board', exact: true }).click();
  await page.reload();
  await expect(page.getByRole('region', { name: 'Saturday, Jun 15' })).toContainText('Frisbee');
});
