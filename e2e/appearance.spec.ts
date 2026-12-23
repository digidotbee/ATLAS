import { expect, test } from '@playwright/test';
import { createTrip, emptyData } from '../src/domain/factory';

for (const theme of ['storm', 'daylight']) {
  for (const width of [320, 390, 1280]) {
    test(`LAUNCH-02: Add times keeps the selected month steady in ${theme} at ${width}px`, async ({ page }, info) => {
      await page.setViewportSize({ width, height: 844 });
      await page.clock.setFixedTime(new Date('2026-12-13T12:00:00Z'));
      await page.route('https://fonts.googleapis.com/**', route => route.abort());
      await page.addInitScript(mode => localStorage.setItem('atlas:theme', mode), theme);
      await page.goto('./new');
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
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
      if (width === 1280) expect(before).toEqual([390, 769]);
      await expect(month.locator('.mc-day.solid')).toHaveCount(2);
      await expect(month.locator('.mc-cell.band')).toHaveCount(6);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      // Keep the sticky header and phone navigation clear of the captured controls.
      await page.mouse.move(0, 0);
      await page.setViewportSize({ width, height: await page.evaluate(() => document.documentElement.scrollHeight) });
      await page.locator('.when-mode-content').screenshot({
        path: info.outputPath(`schedule-times-${theme}-${width}.png`), animations: 'disabled',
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
}

for (const width of [390, 1280]) {
  test(`Storm is the default and saved theme choices survive reload at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('./settings');
    const root = page.locator('html');
    await expect(root).toHaveCSS('color-scheme', 'dark');
    await expect(page.getByRole('button', { name: 'Storm', exact: true })).toHaveAttribute('aria-pressed', 'true');

    await page.getByRole('button', { name: 'Auto', exact: true }).click();
    await page.reload();
    await expect(root).toHaveCSS('color-scheme', 'light');
    await expect(page.getByRole('button', { name: 'Auto', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(root).toHaveCSS('color-scheme', 'dark');

    await page.getByRole('button', { name: 'Daylight', exact: true }).click();
    await page.reload();
    await expect(root).toHaveCSS('color-scheme', 'light');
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
  test(`LAUNCH-01: landscape preserves geometry and uses each theme palette at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('./');
    const art = page.locator('svg.hero-landscape');
    await expect(art).toBeVisible();
    await expect(art).toHaveAttribute('aria-hidden', 'true');
    for (const theme of ['storm', 'daylight']) {
      await page.locator('html').evaluate((root, value) => { root.dataset.theme = value; }, theme);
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
      // Preserve original Storm paint and all mask stops; Meadow uses its approved palette.
      const meadowStopColors = ["rgb(255, 245, 176)","rgb(255, 223, 118)","rgb(244, 196, 73)","rgb(232, 163, 58)","rgb(255, 223, 118)","rgb(255, 223, 118)","rgb(244, 196, 73)","rgb(166, 207, 144)","rgb(214, 231, 172)","rgb(214, 231, 172)","rgb(192, 217, 157)","rgb(166, 207, 144)","rgb(131, 185, 166)","rgb(166, 207, 144)","rgb(185, 217, 168)","rgb(131, 185, 166)","rgb(131, 185, 166)","rgb(131, 185, 166)","rgb(148, 198, 179)","rgb(63, 141, 121)","rgb(212, 229, 162)","rgb(212, 229, 162)","rgb(166, 207, 144)","rgb(63, 141, 121)","rgb(63, 141, 121)","rgb(63, 141, 121)","rgb(78, 154, 134)","rgb(63, 141, 121)"];
      const expectedStops = theme === 'storm' ? comparison.originalStops : comparison.originalStops.map((stop, index) => [
        meadowStopColors[index] ?? stop[0], stop[1], stop[2],
      ]);
      expect(comparison.currentStops).toEqual(expectedStops);
      expect(comparison.currentPaths).toEqual(comparison.originalPaths);
      expect(comparison.currentCircle).toEqual(comparison.originalCircle);
      expect(comparison.aspect).toBeCloseTo(800 / 180, 2);
      expect(comparison.opacity).toBe(width <= 640 ? '0.6' : '0.9');
    }
    await page.addStyleTag({ content: `
      :root[data-theme='daylight'] { --landscape-sun-core-1: #123456; }
      @media (prefers-color-scheme: light) {
        :root[data-theme='auto'] { --landscape-sun-core-1: #123456; }
      }` });
    const firstStop = art.locator('stop').first();
    await expect(firstStop).toHaveCSS('stop-color', 'rgb(18, 52, 86)');
    await page.locator('html').evaluate(root => { root.dataset.theme = 'storm'; });
    await expect(firstStop).toHaveCSS('stop-color', 'rgb(255, 224, 90)');
    await page.locator('html').evaluate(root => { root.dataset.theme = 'auto'; });
    await page.emulateMedia({ colorScheme: 'light' });
    await expect(firstStop).toHaveCSS('stop-color', 'rgb(18, 52, 86)');
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(firstStop).toHaveCSS('stop-color', 'rgb(255, 224, 90)');
  });
}

for (const width of [390, 1280]) {
  test(`LAUNCH-01: compact Venture cards and one Horizon Edge in both themes at ${width}px`, async ({ page }, testInfo) => {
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
    const root = page.locator('html');
    const cards = page.locator('.trip-row');
    await expect(cards).toHaveCount(2);
    const featured = page.locator('.trip-row.featured');
    await expect(featured).toHaveCount(1);
    await expect(featured).toContainText('Next Venture');
    for (const theme of ['storm', 'daylight']) {
      await root.evaluate((element, value) => { element.dataset.theme = value; }, theme);
      await expect(cards.first().locator('h3')).toHaveCSS('font-size', '14px');
      await expect(cards.last().locator('h3')).toHaveCSS('font-size', '14px');
      await expect(cards.first().locator('h3')).toHaveCSS('font-weight', '300');
      await expect(cards.last().locator('h3')).toHaveCSS('font-weight', '300');
      await expect(cards.first().locator('h3')).toHaveCSS('line-height', '20px');
      await expect(featured).toHaveCSS('background-image', /linear-gradient/);
      await expect(featured).toHaveCSS('background-size', '100% 2px');
      await expect(featured).toHaveCSS('transition-duration', '0s');
      await expect(cards.last()).toHaveCSS('background-image', 'none');
      await expect(page.locator('body')).toHaveCSS('background-color', theme === 'storm' ? 'rgb(29, 34, 47)' : 'rgb(241, 246, 233)');
      await expect(page.locator('.hero-card .btn-primary')).toHaveCSS('background-color', theme === 'storm' ? 'rgb(223, 184, 75)' : 'rgb(244, 196, 73)');
      const menu = page.getByRole('button', { name: 'Actions for Sunday Picnic' });
      await expect(menu).toHaveCSS('width', '44px');
      await menu.click();
      await expect(page.getByRole('menu')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.getByRole('menu')).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
      await page.screenshot({ path: testInfo.outputPath(`${theme}-${width}.png`), fullPage: true });
    }
    await page.getByRole('link', { name: /View all/ }).click();
    await expect(page.locator('.trip-row')).toHaveCount(2);
    await expect(page.locator('.trip-row.featured')).toHaveCount(0);
  });
}

for (const width of [390, 1280]) {
  test(`LAUNCH-01: selected scheduling method uses the planning palette at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('./');
    await page.getByRole('link', { name: 'Start a Venture' }).click();
    await page.getByRole('textbox', { name: 'Destination' }).fill('Sunday Picnic');
    await page.getByRole('button', { name: 'Next →', exact: true }).click();
    const modes = page.getByRole('group', { name: 'Date planning mode' });
    for (const theme of ['storm', 'daylight']) {
      await page.locator('html').evaluate((root, value) => { root.dataset.theme = value; }, theme);
      for (const name of ['Set a date', 'Set for date decision']) {
        const selected = modes.getByRole('button', { name: new RegExp('^' + name + '$','i') });
        await selected.click();
        await expect(selected).toHaveAttribute('aria-pressed', 'true');
        await expect(selected).toHaveCSS('background-color', theme === 'storm' ? 'rgb(59, 59, 48)' : 'rgb(255, 241, 202)');
        await expect(selected).toHaveCSS('color', theme === 'storm' ? 'rgb(240, 216, 130)' : 'rgb(128, 89, 22)');
        await expect(modes.locator('button[aria-pressed="true"]')).toHaveCount(1);
      }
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
