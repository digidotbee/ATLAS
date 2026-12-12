import { expect, test } from '@playwright/test';
import { createTrip, emptyData } from '../src/domain/factory';

/**
 * M1 part 4 (D1; plan M1 *Risks*: a link test across all current routes). Every old hash link
 * lands on its path route, every path route opens on a fresh load, and links inside the app
 * change the route without reloading the page.
 */
const data = emptyData();
data.trips = [
  createTrip({
    name: 'Sunday Picnic',
    destination: 'Golden Gate Park',
    region: '',
    timeZone: 'UTC',
    currency: 'USD',
    budgetTotal: 100,
    adults: 4,
    children: 0,
    flexibility: '',
    dateOptions: [{ label: '', start: '2030-06-15', end: '2030-06-15', flightPerPerson: null, flightStatus: 'estimated', notes: '' }],
  }),
];
// A fixed ID: test titles must be the same in every worker.
const id = '0b7f3c52-5d1e-4a9b-8c2d-7e6f5a4b3c21';
data.trips[0].id = id;

test.beforeEach(async ({ page }) => {
  await page.route('https://fonts.googleapis.com/**', (route) => route.abort());
  await page.addInitScript((saved) => {
    if (!localStorage.getItem('atlas:data:v1')) localStorage.setItem('atlas:data:v1', saved);
  }, JSON.stringify(data));
});

const ventureTabs = ['plan', 'dates', 'explore', 'itinerary', 'setup', 'budget'];
const links: [hash: string, path: string, check: (page: import('@playwright/test').Page) => Promise<void>][] = [
  ['#/', '/', (p) => expect(p.getByRole('heading', { name: 'Good things await.' })).toBeVisible()],
  ['#/new', '/new', (p) => expect(p.getByRole('textbox', { name: 'Destination' })).toBeVisible()],
  ['#/all', '/ventures', (p) => expect(p.getByRole('heading', { name: 'All Ventures', exact: true })).toBeVisible()],
  ['#/profile', '/profile', (p) => expect(p.locator('.page')).toBeVisible()],
  ['#/settings', '/settings', (p) => expect(p.getByRole('heading', { name: 'Saving & sync' })).toBeVisible()],
  [`#/trip/${id}`, `/ventures/${id}/plan`, (p) => expect(p.getByRole('heading', { name: 'Sunday Picnic', exact: true })).toBeVisible()],
  ...ventureTabs.map((tab): [string, string, (p: import('@playwright/test').Page) => Promise<void>] => [
    `#/trip/${id}/${tab}`,
    `/ventures/${id}/${tab === 'explore' || tab === 'itinerary' ? 'plan' : tab}`,
    (p) => expect(p.getByRole('heading', { name: 'Sunday Picnic', exact: true })).toBeVisible(),
  ]),
  [`#/trip/${id}/print`, `/ventures/${id}/print`, (p) => expect(p.locator('.print-page')).toBeVisible()],
];

for (const [hash, path, check] of links) {
  test(`M1 the old link ${hash} opens ${path}, and ${path} opens on a fresh load`, async ({ page }) => {
    await page.goto(`./${hash}`);
    await expect(page).toHaveURL((url) => url.pathname === path && url.hash === '');
    await check(page);
    await page.goto(`.${path}`);
    await check(page);
  });
}

test('M1 an unknown path shows Page not found', async ({ page }) => {
  await page.goto('./ventures/x/nope');
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
});

test('M1 links inside the app change the route without reloading, and Back returns', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => ((window as unknown as { stayed: boolean }).stayed = true));
  await page.getByRole('navigation').getByRole('link', { name: 'Ventures' }).first().click();
  await expect(page).toHaveURL((url) => url.pathname === '/ventures');
  await expect(page.getByRole('heading', { name: 'All Ventures', exact: true })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Good things await.' })).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { stayed?: boolean }).stayed)).toBe(true);
});
