import { expect, test } from '@playwright/test';

for (const width of [390, 1280]) {
  test(`Storm is the default and saved theme choices survive reload at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('./#/settings');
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
  test(`LAUNCH-01: landscape matches the original in both themes and inherits theme overrides at ${width}px`, async ({ page }) => {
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
      expect(comparison.currentStops).toEqual(comparison.originalStops);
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
