import { expect, test } from '@playwright/test';
import { createTrip, emptyData } from '../src/domain/factory';

for (const width of [320, 390, 1280]) {
  test(`LAUNCH-02: Add times keeps the selected month steady at ${width}px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 844 });
    await page.clock.setFixedTime(new Date('2026-12-13T12:00:00Z'));
    await page.goto('./new');
    await page.getByRole('textbox', { name: 'Destination' }).fill('Fishing');
    await page.getByRole('button', { name: 'Next →' }).click();
    await page.getByRole('checkbox', { name: 'Single day / evening' }).uncheck();
    await page.getByRole('button', { name: 'Select December 13, 2026' }).click();
    await page.getByRole('button', { name: 'Select December 18, 2026' }).click();

    const month = page.getByRole('group', { name: 'Venture dates' });
    const size = () => month.evaluate(el => {
      const box = el.getBoundingClientRect();
      return [box.width, box.height];
    });
    const before = await size();
    expect(before[0]).toBe(Math.min(390, width - 32));
    await page.getByRole('button', { name: 'Add times' }).click();
    await expect(page.getByRole('combobox', { name: 'Start time', exact: true })).toBeVisible();
    expect(await size()).toEqual(before);
    if (width === 1280) expect(before).toEqual([390, 770]);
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
    await expect(page.locator('.app-header')).toHaveCSS('background-color', 'rgb(16, 43, 52)');
    await expect(page.locator('body')).toHaveCSS('color', 'rgb(249, 247, 238)');
    await expect(page.getByRole('group', { name: 'Theme' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Switch to/ })).toHaveCount(0);
    // Fonts are the app's own files: no page asks Google for them.
    await page.evaluate(() => document.fonts.ready);
    const loaded = () => page.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/['"]/g, '')));
    await expect.poll(loaded).toEqual(expect.arrayContaining(['Barlow Condensed', 'Space Grotesk', 'Space Mono']));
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

for (const width of [390, 1280]) {
  test(`LAUNCH-01: landscape preserves geometry and uses the token palette at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('./');
    const art = page.locator('svg.hero-landscape');
    await expect(art).toBeVisible();
    await expect(art).toHaveAttribute('aria-hidden', 'true');
    const comparison = await art.evaluate(async svg => {
      const response = await fetch(new URL('hero/orivoir-landscape.svg', document.baseURI));
      if (!response.ok) throw new Error('Original SVG reference unavailable');
      const original = new DOMParser().parseFromString(await response.text(), 'image/svg+xml');
      const probe = document.createElement('span');
      document.body.append(probe);
      const originalStops = Array.from(original.querySelectorAll('stop'), stop => {
        probe.style.color = stop.getAttribute('stop-color') ?? '';
        return [getComputedStyle(probe).color, Number(stop.getAttribute('stop-opacity') ?? '1'), Number(stop.getAttribute('offset') ?? '0')];
      });
      probe.remove();
      const currentStops = Array.from(svg.querySelectorAll('stop'), stop => [
        getComputedStyle(stop).stopColor, Number(getComputedStyle(stop).stopOpacity), Number(stop.getAttribute('offset') ?? '0'),
      ]);
      const paths = (root: ParentNode) => Array.from(root.querySelectorAll('path'), path => path.getAttribute('d'));
      const shape = (root: ParentNode, tag: string, attrs: string[]) => attrs.map(attr => root.querySelector(tag)?.getAttribute(attr));
      const bounds = svg.getBoundingClientRect();
      return {
        originalStops, currentStops,
        originalPaths: paths(original), currentPaths: paths(svg),
        originalCircle: shape(original, 'circle', ['cx', 'cy', 'r']),
        currentCircle: shape(svg, 'circle', ['cx', 'cy', 'r']),
        aspect: bounds.width / bounds.height,
        opacity: getComputedStyle(svg).opacity,
      };
    });
    expect(comparison.currentStops).toEqual(comparison.originalStops);
    expect(comparison.currentPaths).toEqual(comparison.originalPaths);
    expect(comparison.currentCircle).toEqual(comparison.originalCircle);
    expect(comparison.aspect).toBeCloseTo(800 / 180, 2);
    expect(comparison.opacity).toBe(width <= 640 ? '0.6' : '0.9');
  });
}

for (const width of [390, 1280]) {
  test(`LAUNCH-01: compact Venture cards and one marked next Venture at ${width}px`, async ({ page }, testInfo) => {
    const data = emptyData();
    data.trips = ['Sunday Picnic', 'Ridge to Cove'].map((name, index) => createTrip({
      name, destination: name, region: '', timeZone: 'UTC', currency: 'USD', budgetTotal: 100,
      adults: 4, children: 0, flexibility: '',
      dateOptions: [{ label: '', start: `2030-06-${15 + index}`, end: `2030-06-${15 + index}`, flightPerPerson: null, flightStatus: 'estimated', notes: '' }],
    }));
    await page.addInitScript(value => localStorage.setItem('atlas:data:v1', JSON.stringify(value)), data);
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('./');
    const cards = page.locator('.trip-row');
    await expect(cards).toHaveCount(2);
    const featured = page.locator('.trip-row.featured');
    await expect(featured).toHaveCount(1);
    await expect(featured).toContainText('Next Venture');
    for (const card of [cards.first(), cards.last()]) {
      await expect(card.locator('h3')).toHaveCSS('font-size', '16px');
      await expect(card.locator('h3')).toHaveCSS('font-weight', '700');
    }
    await expect(featured).toHaveCSS('border-top-color', 'rgb(255, 228, 161)');
    await expect(featured).toHaveCSS('transition-duration', '0s');
    await expect(cards.last()).not.toHaveCSS('border-top-color', 'rgb(255, 228, 161)');
    await expect(page.locator('.hero-card .btn-primary')).toHaveCSS('background-color', 'rgb(255, 228, 161)');
    const menu = page.getByRole('button', { name: 'Actions for Sunday Picnic' });
    await expect(menu).toHaveCSS('width', '44px');
    await menu.click();
    await expect(page.getByRole('menu')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('menu')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath(`home-${width}.png`), fullPage: true });
    await page.getByRole('link', { name: /View all/ }).click();
    await expect(page.locator('.trip-row')).toHaveCount(2);
    await expect(page.locator('.trip-row.featured')).toHaveCount(0);
  });
}

for (const width of [390, 1280]) {
  test(`LAUNCH-01: selected scheduling method is the sky one at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('./');
    await page.getByRole('link', { name: 'Start a Venture' }).click();
    await page.getByRole('textbox', { name: 'Destination' }).fill('Sunday Picnic');
    await page.getByRole('button', { name: 'Next →', exact: true }).click();
    const modes = page.getByRole('group', { name: 'Date planning mode' });
    for (const name of ['Set a date', 'Set for date decision']) {
      const selected = modes.getByRole('button', { name: new RegExp('^' + name + '$','i') });
      await selected.click();
      await expect(selected).toHaveAttribute('aria-pressed', 'true');
      await expect(selected).toHaveCSS('background-color', 'rgb(175, 211, 223)');
      await expect(selected).toHaveCSS('color', 'rgb(16, 43, 52)');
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
