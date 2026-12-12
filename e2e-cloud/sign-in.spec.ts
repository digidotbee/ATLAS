import { expect, test, type Page } from '@playwright/test';

/**
 * M1 part 2 (implementation plan M1 *Verify*): sign-in with the draft restored, and launching
 * then reopening a Venture in another browser session. Needs scripts/e2e-cloud.sh's local Supabase.
 */
const MAILPIT = process.env.MAILPIT_URL ?? 'http://127.0.0.1:54324';

/** The newest 6-digit code Mailpit caught for this address. */
async function codeFor(email: string, after: number): Promise<string> {
  const deadline = Date.now() + 20_000;
  while (Date.now() < deadline) {
    const res = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`);
    const list = (await res.json()) as { messages: { ID: string; Created: string; Subject: string }[] };
    const fresh = list.messages.filter((m) => Date.parse(m.Created) >= after);
    if (fresh.length > 0) {
      const message = (await (await fetch(`${MAILPIT}/api/v1/message/${fresh[0].ID}`)).json()) as { Subject: string; Text: string };
      expect(message.Subject).toBe('Your ORIVOIR code');
      const code = /\b(\d{6})\b/.exec(message.Text)?.[1];
      if (!code) throw new Error(`No 6-digit code in the email: ${message.Text}`);
      return code;
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`No code email reached ${email}`);
}

/** supabase/config.toml allows one code request per address a second (`max_frequency`). */
const CODE_GAP_MS = 1500;

async function signIn(page: Page, email: string) {
  const asked = Date.now() - 1000;
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByRole('button', { name: 'Email me a code' }).click();
  await expect(page.getByText(`We sent a code to ${email}.`)).toBeVisible();
  await page.getByLabel('6-digit code').fill(await codeFor(email, asked));
  await page.getByRole('button', { name: 'Log in' }).click();
}

async function draftToLaunch(page: Page) {
  await page.route('https://fonts.googleapis.com/**', (route) => route.abort());
  await page.goto('./');
  await page.getByRole('link', { name: 'Start a Venture' }).click();
  await page.getByRole('textbox', { name: 'Destination' }).fill('Point Reyes');
  await page.getByText('Fine-tune the details (optional)').click();
  await page.getByLabel('Name this Venture').fill('Tide pools');
  const next = page.getByRole('button', { name: 'Next →', exact: true });
  await next.click();
  await page.getByRole('button', { name: /^set a date$/i }).click();
  await page.getByRole('button', { name: 'Next month' }).click();
  await page.locator('button[aria-label^="Select "]:not([disabled])').nth(10).click();
  await next.click();
  await page.getByLabel('Adults').fill('3');
  await next.click();
  await page.getByRole('button', { name: 'Per person' }).click();
  await page.getByLabel('Budget per person').fill('120');
}

test('M1 sign-in at launch keeps the draft through a reload, then launches into the account', async ({ page }) => {
  const email = `planner-${Date.now()}@example.test`;
  await draftToLaunch(page);
  await page.getByRole('button', { name: 'Launch Venture' }).click();
  await expect(page.getByRole('heading', { name: 'Log in or sign up' })).toBeVisible();

  // Ask for the code, then lose the page: the draft was saved before the code was sent.
  const asked = Date.now() - 1000;
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByRole('button', { name: 'Email me a code' }).click();
  await expect(page.getByText(`We sent a code to ${email}.`)).toBeVisible();
  await codeFor(email, asked);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Budget & Launch' })).toBeVisible();
  const preview = page.getByRole('region', { name: 'Invite card preview' });
  await expect(preview).toContainText('Tide pools');
  await expect(page.getByLabel('Budget per person')).toHaveValue('120');

  // After the reload, sign in again with a fresh code.
  await page.waitForTimeout(CODE_GAP_MS);
  await page.getByRole('button', { name: 'Launch Venture' }).click();
  await signIn(page, email);

  // Signing in shares and launches nothing: the same draft and preview are waiting.
  await expect(page.getByText(`You’re signed in as ${email}.`, { exact: false })).toBeVisible();
  await expect(preview).toContainText('Tide pools');
  await page.getByRole('button', { name: 'Launch Venture' }).click();
  await expect(page).toHaveURL(/#\/trip\/[0-9a-f-]{36}\/plan$/);
  await expect(page.getByRole('heading', { name: 'Tide pools' })).toBeVisible();
});

test('M1 a launched Venture reopens in another browser session after sign-in', async ({ page, browser }) => {
  const email = `planner-${Date.now()}@example.test`;
  await draftToLaunch(page);
  await page.getByRole('button', { name: 'Launch Venture' }).click();
  await signIn(page, email);
  await expect(page.getByText(`You’re signed in as ${email}.`, { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Launch Venture' }).click();
  await expect(page).toHaveURL(/#\/trip\/[0-9a-f-]{36}\/plan$/);
  const ventureUrl = page.url();

  // Another browser session: nothing in its storage, so the Venture can only come from the account.
  await page.waitForTimeout(CODE_GAP_MS);
  const other = await browser.newContext();
  const second = await other.newPage();
  await second.route('https://fonts.googleapis.com/**', (route) => route.abort());
  await second.goto('./#/settings');
  await signIn(second, email);
  await expect(second.getByText(`Signed in as ${email}.`, { exact: false })).toBeVisible();
  await second.goto(ventureUrl);
  await expect(second.getByRole('heading', { name: 'Tide pools' })).toBeVisible();
  expect(await second.evaluate(() => localStorage.getItem('atlas:data:v1'))).not.toContain('Tide pools');
  await other.close();
});
