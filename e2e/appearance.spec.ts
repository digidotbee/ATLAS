import { expect, test } from '@playwright/test';
import { createTrip, emptyData } from '../src/domain/factory';

for (const width of [320, 390, 1280]) {
  test(`LAUNCH-02: Add times keeps the selected month steady at ${width}px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 844 });
    await page.clock.setFixedTime(new Date('2026-12-13T12:00:00Z'));
    await page.goto('./new');
    await page.getByRole('textbox', { name: 'Destination, spot or vibe' }).fill('Fishing');
    await page.getByRole('button', { name: 'Pick dates →' }).click();
    await page.getByRole('checkbox', { name: 'Single day / evening' }).uncheck();
    await page.getByRole('button', { name: 'Select December 13, 2026' }).click();
    await page.getByRole('button', { name: 'Select December 18, 2026' }).click();

    const month = page.getByRole('group', { name: 'Venture dates' });
    const size = () => month.evaluate(el => {
      const box = el.getBoundingClientRect();
      return [box.width, box.height];
    });
    // Every calendar is a sheet of paper (PRD v0.98), and its chosen days are deep teal ink.
    await expect(month).toHaveCSS('background-color', 'rgb(244, 241, 230)');
    await expect(month.locator('.mc-day.solid').first()).toHaveCSS('background-color', 'rgb(18, 46, 54)');
    const before = await size();
    expect(before[0]).toBe(Math.min(390, width - 32));
    await page.getByRole('button', { name: 'Add times' }).click();
    await expect(page.getByRole('combobox', { name: 'Start time', exact: true })).toBeVisible();
    expect(await size()).toEqual(before);
    if (width === 1280) expect(before).toEqual([390, 828]);
    await expect(month.locator('.mc-day.solid')).toHaveCount(2);
    await expect(month.locator('.mc-cell.band')).toHaveCount(6);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    // Keep the sticky header and phone navigation clear of the captured controls.
    await page.mouse.move(0, 0);
    await page.setViewportSize({ width, height: await page.evaluate(() => document.documentElement.scrollHeight) });
    await page.locator('.when-mode-content').screenshot({
      path: info.outputPath(`schedule-times-${width}.png`), animations: 'disabled',
    });
    await page.setViewportSize({ width, height: 844 });
    await page.getByRole('button', { name: 'Remove times' }).click();
    expect(await size()).toEqual(before);

    if (width === 320) {
      await page.getByRole('button', { name: /^set for date decision$/i }).click();
      // LAUNCH-03: the proposed-dates calendar and its hint fit a 320px phone.
      await expect(page.getByRole('group', { name: 'Proposed dates' })).toBeVisible();
      const hint = page.locator('.proposal-hint');
      expect(await hint.evaluate(p => p.scrollWidth <= p.clientWidth)).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    }
  });
}

for (const width of [390, 1280]) {
  test(`there is one look, whatever the device or an old saved theme says, at ${width}px`, async ({ page }) => {
    const outside: string[] = [];
    page.on('request', (request) => { if (/googleapis|gstatic/.test(request.url())) outside.push(request.url()); });
    await page.setViewportSize({ width, height: 844 });
    await page.addInitScript(() => localStorage.setItem('atlas:theme', 'daylight'));
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('./settings');
    await expect(page.locator('html')).toHaveCSS('color-scheme', 'dark');
    await expect(page.locator('.app-header')).toHaveCSS('background-color', 'rgb(18, 46, 54)');
    await expect(page.locator('body')).toHaveCSS('color', 'rgb(245, 243, 236)');
    await expect(page.getByRole('group', { name: 'Theme' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Switch to/ })).toHaveCount(0);
    // Fonts are the app's own files: no page asks Google for them. DM Mono comes with Home's slides.
    await page.goto('./');
    await page.evaluate(() => document.fonts.ready);
    const loaded = () => page.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/['"]/g, '')));
    await expect.poll(loaded).toEqual(expect.arrayContaining(['Bebas Neue', 'Barlow Semi Condensed', 'DM Mono']));
    expect(outside).toEqual([]);
  });
}

test('the busy sync dot pulses only when motion is allowed', async ({ page }) => {
  await page.goto('./');
  // Isolate the busy style without connecting a Gist or depending on network timing.
  await page.locator('body').evaluate(body => {
    const badge = document.createElement('span');
    badge.className = 'sync-badge sync-busy';
    badge.append(document.createElement('i'), 'Syncing…');
    body.append(badge);
  });
  const dot = page.locator('.sync-busy i');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(dot).toBeVisible();
  await expect(dot).toHaveCSS('animation-name', 'none');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(dot).toHaveCSS('animation-name', 'pulse');
});

for (const width of [320, 390, 1280]) {
  test(`LAUNCH-01: the masthead moves, stops on a tap and stands still on request at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('./');
    const track = page.locator('.masthead-track');
    await expect(track).toHaveCSS('animation-play-state', 'running');
    await page.getByRole('button', { name: 'Pause the moving title' }).click();
    await expect(track).toHaveCSS('animation-play-state', 'paused');
    // The name is the same size in the masthead and in every other header.
    const nameWidth = () => page.locator('.name-face').first().evaluate(el => el.getBoundingClientRect().width);
    const inMasthead = await nameWidth();
    // It stays stopped on the way to another page and back.
    await page.getByRole('link', { name: 'Ventures', exact: true }).filter({ visible: true }).click();
    await expect(page.locator('.masthead')).toHaveCount(0);
    expect(Math.abs(await nameWidth() - inMasthead)).toBeLessThan(0.2);
    await page.getByRole('link', { name: 'ifcancan home' }).click();
    await expect(track).toHaveCSS('animation-play-state', 'paused');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(track).toHaveCSS('animation-name', 'none');
    const saying = (await track.locator('svg').first().boundingBox())!;
    expect(saying.x).toBeGreaterThanOrEqual(0);
    expect(saying.x + saying.width).toBeLessThanOrEqual(width);
    await expect(page.getByRole('heading', { level: 1, name: 'Can we…?' })).toBeVisible();
    await expect.poll(() => page.locator('.welcome-picture img').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  });
}

for (const width of [390, 1280]) {
  test(`LAUNCH-01: the next Venture's slide, then the others in rows at ${width}px`, async ({ page }, testInfo) => {
    const data = emptyData();
    data.trips = ['Ridge to Cove', 'Sunday Picnic', 'Harvest Table'].map((name, index) => createTrip({
      name, destination: name, region: '', timeZone: 'UTC', currency: 'USD', budgetTotal: 100,
      adults: 4, children: 0, flexibility: '',
      dateOptions: [{ label: '', start: `2030-06-${17 - index}`, end: `2030-06-${17 - index}`, flightPerPerson: null, flightStatus: 'estimated', notes: '' }],
    }));
    await page.addInitScript(value => localStorage.setItem('atlas:data:v1', JSON.stringify(value)), data);
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('./');
    await expect(page.getByRole('heading', { level: 1, name: 'Next up: Harvest Table' })).toBeAttached();
    await expect(page.locator('.next-venture .venture-slide > svg')).toBeVisible();
    const rows = page.locator('.venture-row');
    await expect(rows.locator('h3')).toHaveText(['Sunday Picnic', 'Ridge to Cove']);
    await expect(rows.first().locator('.venture-thumb > svg')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath(`home-${width}.png`), fullPage: true });

    await page.getByRole('link', { name: 'View all' }).click();
    await expect(rows).toHaveCount(3);
    const menu = page.getByRole('button', { name: 'Actions for Sunday Picnic' });
    await expect(menu).toHaveCSS('width', '44px');
    await menu.click();
    await expect(page.getByRole('menu')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('menu')).toHaveCount(0);
    // The whole row opens the Venture.
    await rows.nth(1).click({ position: { x: 40, y: 40 } });
    await expect(page).toHaveURL(/\/ventures\/[^/]+\/plan$/);
  });
}

for (const width of [390, 1280]) {
  test(`LAUNCH-01: selected scheduling method is the sky one at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('./');
    await page.getByRole('link', { name: 'Plan something' }).first().click();
    await page.getByRole('textbox', { name: 'Destination, spot or vibe' }).fill('Sunday Picnic');
    await page.getByRole('button', { name: 'Pick dates →', exact: true }).click();
    const modes = page.getByRole('group', { name: 'Date planning mode' });
    for (const name of ['Set a date', 'Set for date decision']) {
      const selected = modes.getByRole('button', { name: new RegExp('^' + name + '$','i') });
      await selected.click();
      await expect(selected).toHaveAttribute('aria-pressed', 'true');
      await expect(selected).toHaveCSS('background-color', 'rgb(176, 212, 223)');
      await expect(selected).toHaveCSS('color', 'rgb(18, 46, 54)');
      await expect(modes.locator('button[aria-pressed="true"]')).toHaveCount(1);
    }
  });
}

test('the ⋯ menu stays on the screen under a long Venture title on a phone', async ({ page }) => {
  const data = emptyData();
  data.trips = [createTrip({
    name: 'Tell Me About Your Goals', destination: '', region: '', timeZone: 'UTC', currency: 'USD', budgetTotal: null, adults: 4, children: 0, flexibility: '',
    dateOptions: [{ label: '', start: '2030-06-15', end: '2030-06-15', flightPerPerson: null, flightStatus: 'estimated', notes: '' }],
  })];
  await page.setViewportSize({ width: 360, height: 780 });
  await page.addInitScript(value => localStorage.setItem('atlas:data:v1', JSON.stringify(value)), data);
  await page.goto(`./ventures/${data.trips[0].id}/dates`);
  await page.locator('.trip-header .more-btn').click();
  const box = (await page.locator('.trip-menu-list').boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(360);
});

test('the last cancelled Venture keeps every action above the phone navigation', async ({ page }) => {
  const data = emptyData();
  data.trips = Array.from({ length: 8 }, (_, i) => ({
    ...createTrip({
      name: 'Cruising ' + i, destination: 'Home', region: '', timeZone: 'UTC', currency: 'USD', budgetTotal: null,
      adults: 4, children: 0, flexibility: '',
      dateOptions: [{ label: '', start: '2030-06-15', end: '2030-06-15', flightPerPerson: null, flightStatus: 'estimated', notes: '' }],
    }),
    cancelledAt: '2026-12-29T12:00:00Z',
  }));
  await page.setViewportSize({ width: 360, height: 610 });
  await page.addInitScript(value => localStorage.setItem('atlas:data:v1', JSON.stringify(value)), data);
  await page.goto('./ventures');
  const trigger = page.locator('.venture-row .more-btn').last();
  await expect(trigger).toBeAttached();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await trigger.click();
  const menu = page.getByRole('menu');
  const nav = page.locator('.bottom-nav');
  await expect(menu).toBeVisible();
  expect(await menu.evaluate(el => el.getBoundingClientRect().bottom)).toBeLessThanOrEqual(
    await nav.evaluate(el => el.getBoundingClientRect().top),
  );
  await page.getByRole('menuitem', { name: 'Exit' }).click({ trial: true, timeout: 2000 });
});
