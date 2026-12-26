import { expect, test } from '@playwright/test';
import { createTrip, emptyData } from '../src/domain/factory';

/** Design system §10: everything that expands opens the same way, and at once with reduced motion. */
const trip = createTrip({
  name: 'Saturday dinner', destination: 'Saturday dinner', region: '', timeZone: 'UTC',
  currency: 'USD', budgetTotal: null, adults: 3, children: 0, flexibility: '',
  dateOptions: [{ label: '', start: '2030-06-15', end: '2030-06-15', flightPerPerson: null, flightStatus: 'estimated', notes: '' }],
});

test.beforeEach(async ({ page }) => {
  await page.addInitScript((saved) => localStorage.setItem('atlas:data:v1', saved), JSON.stringify({ ...emptyData(), trips: [trip] }));
});

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(`expanding parts ${reducedMotion === 'reduce' ? 'open at once with reduced motion' : 'open and close with motion'}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    await page.goto(`/ventures/${trip.id}/plan`);
    const moves = (name: string) => page.getByRole('button', { name, exact: true }).evaluate((el: HTMLElement) => {
      el.click();
      return new Promise<number>((done) => setTimeout(() => done(document.querySelectorAll('.reveal[data-moving]').length)));
    });
    const field = page.getByLabel('Max crew opt-ins', { exact: true });
    const moving = reducedMotion === 'reduce' ? 0 : 1;
    expect(await moves('Invite your Crew')).toBe(moving);
    await expect(field).toBeVisible();
    await page.waitForFunction(() => document.querySelector('.invite-reveal')!.clientHeight > 40);
    // A second tap partway turns it around, and the form leaves once it's closed.
    expect(await moves('Close invite')).toBe(moving);
    await expect(field).toHaveCount(0);
    await expect(page.locator('.reveal[data-moving]')).toHaveCount(0);
  });
}

test('a phone keeps every part inside the screen while it opens', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(`/ventures/${trip.id}/plan`);
  for (const name of ['Invite your Crew', 'Add adults and children', 'Add a note', 'Add to the Venture']) {
    await page.getByRole('button', { name, exact: true }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  }
});
