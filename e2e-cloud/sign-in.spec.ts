import { execFileSync } from 'node:child_process';
import { expect, test, type Page, type Browser, type BrowserContext } from '@playwright/test';

/**
 * M1 part 2 (implementation plan M1 *Verify*): sign-in with the draft restored, and launching
 * then reopening a Venture in another browser session. Needs scripts/e2e-cloud.sh's local Supabase.
 */
const MAILPIT = process.env.MAILPIT_URL ?? 'http://127.0.0.1:24324';

/** The newest 6-digit code Mailpit caught for this address. */
async function codeFor(email: string, after: number): Promise<string> {
  const deadline = Date.now() + 20_000;
  while (Date.now() < deadline) {
    const res = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`);
    const list = (await res.json()) as { messages: { ID: string; Created: string; Subject: string }[] };
    const fresh = list.messages.filter((m) => Date.parse(m.Created) >= after);
    if (fresh.length > 0) {
      const message = (await (await fetch(`${MAILPIT}/api/v1/message/${fresh[0].ID}`)).json()) as { Subject: string; Text: string };
      expect(message.Subject).toBe('Your ifcancan code');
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

/** A new account meets the sign-up step, What should we call you? (M2), and gives its name; a returning one doesn't. */
async function signIn(page: Page, email: string, newAccount = true, name = 'Dot') {
  const asked = Date.now() - 1000;
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByRole('button', { name: 'Email me a code' }).click();
  await expect(page.getByText(`We sent a code to ${email}.`)).toBeVisible();
  await page.getByLabel('6-digit code').fill(await codeFor(email, asked));
  await page.getByRole('button', { name: 'Log in' }).click();
  if (newAccount) {
    await expect(page.getByRole('heading', { name: 'What should we call you?' })).toBeVisible();
    await page.getByLabel('Display name').fill(name);
    await page.getByRole('button', { name: /^(Save and continue|Return to my Venture|Return to invitation|Continue)$/ }).click();
  }
}

/** Settings links to the log in screen, which returns there signed in. */
async function signInFromSettings(page: Page, email: string, newAccount = true) {
  await page.getByRole('link', { name: 'Log in or sign up' }).click();
  await expect(page).toHaveURL(/\/login\?next=%2Fsettings$/);
  await signIn(page, email, newAccount);
  await expect(page).toHaveURL(/\/settings$/);
}

async function draftToLaunch(page: Page) {
  await page.goto('./');
  await page.getByRole('link', { name: 'Plan something' }).first().click();
  await page.getByRole('textbox', { name: 'Destination, spot or vibe' }).fill('Tide pools');
  await page.getByLabel('Where?').fill('Point Reyes');
  const next = page.getByRole('button', { name: 'Pick dates →', exact: true });
  await next.click();
  await page.getByRole('button', { name: /^set a date$/i }).click();
  // The months scroll; pick from next month, as a person paging forward would.
  await page.locator('.mc-month').nth(1).locator('button[aria-label^="Select "]:not([disabled])').nth(10).click();
}

test('M1 sign-in at launch keeps the draft through a reload, then launches into the account', async ({ page }) => {
  const email = `planner-${Date.now()}@example.test`;
  await draftToLaunch(page);
  await page.getByRole('button', { name: 'Launch Venture' }).click();
  await expect(page.getByRole('heading', { name: 'Log in or sign up' })).toBeVisible();

  await expect(page).toHaveURL(/\/login\?next=%2Fnew$/);
  await expect(page.getByText('Your draft is saved. Nothing is shared until you launch.')).toBeVisible();

  // Ask for the code, then lose the page: the draft was saved before the log in screen opened.
  const asked = Date.now() - 1000;
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByRole('button', { name: 'Email me a code' }).click();
  await expect(page.getByText(`We sent a code to ${email}.`)).toBeVisible();
  await codeFor(email, asked);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Log in or sign up' })).toBeVisible();
  await page.getByRole('link', { name: 'Back to your draft' }).click();
  await expect(page.getByRole('heading', { name: 'Schedule' })).toBeVisible();
  await expect(page.getByText('Step 2 of 2')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Edit Set the Scene' })).toContainText('Tide pools');

  // After the reload, sign in again with a fresh code.
  await page.waitForTimeout(CODE_GAP_MS);
  await page.getByRole('button', { name: 'Launch Venture' }).click();
  await signIn(page, email);

  // Signing in shares and launches nothing: the same draft is waiting.
  await expect(page.getByText(`You’re signed in as ${email}.`, { exact: false })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Edit Set the Scene' })).toContainText('Tide pools');
  await page.getByRole('button', { name: 'Launch Venture' }).click();
  await expect(page).toHaveURL(/\/ventures\/[0-9a-f-]{36}\/plan$/);
  await expect(page.getByRole('heading', { name: 'Tide pools' })).toBeVisible();
});

test('M1 a launched Venture reopens in another browser session after sign-in', async ({ page, browser }) => {
  const email = `planner-${Date.now()}@example.test`;
  await draftToLaunch(page);
  await page.getByRole('button', { name: 'Launch Venture' }).click();
  await signIn(page, email);
  await expect(page.getByText(`You’re signed in as ${email}.`, { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Launch Venture' }).click();
  await expect(page).toHaveURL(/\/ventures\/[0-9a-f-]{36}\/plan$/);
  const ventureUrl = page.url();

  // Another browser session: nothing in its storage, so the Venture can only come from the account.
  await page.waitForTimeout(CODE_GAP_MS);
  const other = await browser.newContext();
  const second = await other.newPage();
  await second.goto('./settings');
  // The account already has its name, so no sign-up step this time.
  await signInFromSettings(second, email, false);
  await expect(second.getByText(`Signed in as ${email}.`, { exact: false })).toBeVisible();
  await expect(second.getByText('Dot', { exact: true })).toBeVisible();
  await second.goto(ventureUrl);
  await expect(second.getByRole('heading', { name: 'Tide pools' })).toBeVisible();
  expect(await second.evaluate(() => localStorage.getItem('atlas:data:v1'))).not.toContain('Tide pools');
  await other.close();
});

/** Renames the open Venture in **Edit Venture**. */
async function rename(page: Page, name: string) {
  await page.getByRole('button', { name: 'Rename Venture', exact: true }).click();
  await page.getByLabel('Venture name').fill(name);
  await page.getByRole('button', { name: 'Save changes', exact: true }).click();
}

test('LAUNCH-03 a second session showing an older version can’t save over a newer one, and says so', async ({ page, browser }) => {
  const email = `planner-${Date.now()}@example.test`;
  await draftToLaunch(page);
  await page.getByRole('button', { name: 'Launch Venture' }).click();
  await signIn(page, email);
  await page.getByRole('button', { name: 'Launch Venture' }).click();
  await expect(page).toHaveURL(/\/ventures\/[0-9a-f-]{36}\/plan$/);
  const setup = page.url().replace(/plan$/, 'setup');

  await page.waitForTimeout(CODE_GAP_MS);
  const other = await browser.newContext();
  const second = await other.newPage();
  await second.goto('./settings');
  await signInFromSettings(second, email, false);
  await second.goto(setup);
  await expect(second.getByRole('heading', { name: 'Tide pools' })).toBeVisible();

  await page.goto(setup);
  const saved = page.waitForResponse((r) => r.url().includes('/rpc/write_venture') && r.ok());
  await rename(page, 'Tide pools at dawn');
  await saved;

  // The second session still shows the first title, and edits it.
  await rename(second, 'Older session');
  const notice = second.getByText('Tide pools at dawn was changed in another tab or on another device. This is the newer version, so your last change wasn’t saved.');
  await expect(notice).toBeVisible();
  await expect(second.getByRole('heading', { name: 'Tide pools at dawn' })).toBeVisible();
  await second.getByRole('button', { name: 'Got it' }).click();
  await expect(notice).toBeHidden();

  // From the newer version, its next edit saves.
  const again = second.waitForResponse((r) => r.url().includes('/rpc/write_venture') && r.ok());
  await rename(second, 'Dawn, together');
  await again;
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Dawn, together' })).toBeVisible();
  await other.close();
});

test('LAUNCH-03 proposed dates save to the account as one window per run and reopen in another session', async ({ page, browser }) => {
  const email = `planner-${Date.now()}@example.test`;
  await page.goto('./settings');
  await signInFromSettings(page, email);
  await page.goto('./new');
  await page.getByRole('textbox', { name: 'Destination, spot or vibe' }).fill('Marin Headlands');
  await page.getByRole('button', { name: 'Pick dates →', exact: true }).click();
  await page.getByRole('button', { name: /^set for date decision$/i }).click();
  await page.getByRole('button', { name: 'One day or evening' }).click();
  const days = page.locator('.proposal-calendar .mc-month').nth(1).locator('button.mc-day:not([disabled])');
  await days.nth(3).click();
  await days.nth(9).click();
  await days.nth(6).click();
  const runs = page.getByRole('list', { name: 'Proposed date ranges' }).getByRole('listitem');
  await expect(runs).toHaveCount(2);
  await page.getByRole('button', { name: 'In 3 days' }).click();
  await page.getByRole('button', { name: 'Launch Venture' }).click();
  await expect(page).toHaveURL(/\/ventures\/[0-9a-f-]{36}\/plan$/);
  const ventureUrl = page.url();
  await expect(page.locator('.board-cover')).toContainText('Time left to pick dates');

  await page.waitForTimeout(CODE_GAP_MS);
  const other = await browser.newContext();
  const second = await other.newPage();
  await second.goto('./settings');
  await signInFromSettings(second, email, false);
  await second.goto(ventureUrl);
  await expect(second.getByRole('heading', { name: 'Marin Headlands' })).toBeVisible();
  // Both runs, split by the struck day, come back from the account.
  await expect(second.getByRole('img', { name: /^Venture card preview/ })).toHaveAccessibleName(/\w{3}, \w{3} \d+ – \w{3}, \w{3} \d+, (\w{3}, \w{3} \d+|\+1 more)/);
  await other.close();
});

test('M1 importing Ventures saved in this browser is idempotent', async ({ page }) => {
  const email = `planner-${Date.now()}@example.test`;
  const browserVenture = {
    id: '6f1c2b0e-8a4d-4c7e-9b1a-2d3e4f5a6b7c',
    name: 'Harbor picnic',
    destination: 'Sausalito',
    region: 'CA',
    timeZone: 'America/Los_Angeles',
    currency: 'USD',
    budgetTotal: 200,
    contingencyPct: 10,
    travelers: { adults: 2, children: 0 },
    flexibility: '',
    dateOptions: [],
    chosenDateId: null,
    answers: { purpose: 'Easy and sunny', kids: 'Bring the stroller' },
    candidates: [],
    dayNotes: {},
    notes: '',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
  const saved = JSON.stringify({
    schemaVersion: 1,
    profile: { familyName: '', homeAirport: '', defaultCurrency: 'USD', defaultAdults: 2, defaultChildren: 0, interests: [], notes: '' },
    trips: [browserVenture],
    updatedAt: '2026-01-01T00:00:00.000Z',
  });
  const seed = async () => {
    await page.evaluate((data) => localStorage.setItem('atlas:data:v1', data), saved);
    await page.reload();
  };

  await page.goto('./settings');
  await seed();
  await signInFromSettings(page, email);
  await expect(page.getByText(`Signed in as ${email}.`, { exact: false })).toBeVisible();

  // Nothing is imported until the Planner taps the button.
  await page.goto('./');
  const offer = page.getByRole('region', { name: 'Bring your Ventures into your account?' });
  await expect(offer).toContainText('Harbor picnic');
  await offer.getByRole('button', { name: 'Import 1 Venture' }).click();
  await expect(page.getByText('Imported 1 Venture into your account.')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('atlas:data:v1'))).not.toContain('Harbor picnic');
  await expect(page.getByRole('heading', { name: 'Harbor picnic' })).toHaveCount(1);

  // The same browser data again (another tab, a Gist copy): the account still holds one.
  await seed();
  await expect(offer).toContainText('Harbor picnic');
  await offer.getByRole('button', { name: 'Import 1 Venture' }).click();
  await expect(page.getByText('Your account already had 1 Venture from an earlier import, so nothing was copied twice.')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('atlas:data:v1'))).not.toContain('Harbor picnic');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Harbor picnic' })).toHaveCount(1);
});

test('CREW-01 sign up saves a name and a photo to the account, private to it, and both can change', async ({ page, browser }) => {
  const email = `person-${Date.now()}@example.test`;
  await page.goto('./settings');
  await page.getByRole('link', { name: 'Log in or sign up' }).click();
  await signIn(page, email, false);

  await expect(page.getByRole('heading', { name: 'What should we call you?' })).toBeVisible();
  // A 600 × 400 PNG drawn in the page: the app crops it to a 256-pixel square JPEG before upload.
  const png = await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 600;
    canvas.height = 400;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#3f8d79';
    ctx.fillRect(0, 0, 600, 400);
    const blob = await new Promise<Blob>((resolve) => canvas.toBlob((b) => resolve(b!), 'image/png'));
    return Array.from(new Uint8Array(await blob.arrayBuffer()));
  });
  await page.getByLabel('Choose a photo').setInputFiles({ name: 'me.png', mimeType: 'image/png', buffer: Buffer.from(png) });
  await expect(page.locator('.profile-preview-avatar img')).toBeVisible();
  await page.getByLabel('Display name').fill('Linda');
  await page.getByRole('button', { name: 'Save and continue' }).click();
  await expect(page).toHaveURL(/\/settings$/);

  // The photo comes back from ifcancan's storage, through a signed address, at 256 × 256.
  await expect(page.getByText('Linda', { exact: true })).toBeVisible();
  const avatar = page.locator('.profile-avatar img');
  await expect(avatar).toHaveAttribute('src', /\/storage\/v1\/object\/sign\/profile-photos\//);
  await expect.poll(() => avatar.evaluate((img: HTMLImageElement) => `${img.naturalWidth}x${img.naturalHeight}`)).toBe('256x256');
  const photoUrl = await avatar.getAttribute('src');

  // The bucket is private: the file's public address serves nothing.
  const publicUrl = photoUrl!.replace('/object/sign/', '/object/public/').replace(/\?.*$/, '');
  expect((await fetch(publicUrl)).status).toBeGreaterThanOrEqual(400);

  // Change the name and remove the photo.
  await page.getByRole('button', { name: 'Change name or photo' }).click();
  await page.getByLabel('Display name').fill('Linda K');
  await page.getByRole('button', { name: 'Remove photo' }).click();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Linda K', { exact: true })).toBeVisible();
  await expect(page.locator('.profile-avatar img')).toHaveCount(0);

  // Another browser session sees the same account's name.
  await page.waitForTimeout(CODE_GAP_MS);
  const other = await browser.newContext();
  const second = await other.newPage();
  await second.goto('./settings');
  await signInFromSettings(second, email, false);
  await expect(second.getByText('Linda K', { exact: true })).toBeVisible();
  await other.close();
});

test('CREW-01 / CREW-04 / CREW-05 / CREW-09 a guest answers from the copied invite without an account, the Planner sees them on Who and can remove them', async ({ page, browser, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const email = `planner-${Date.now()}@example.test`;
  await page.goto('./settings');
  await signInFromSettings(page, email);
  await page.goto('./new');
  await page.getByRole('textbox', { name: 'Destination, spot or vibe' }).fill('Cabin weekend');
  await page.getByRole('button', { name: 'Pick dates →', exact: true }).click();
  await page.getByRole('button', { name: /^set for date decision$/i }).click();
  const days = page.locator('.proposal-calendar .mc-month').nth(1).locator('button.mc-day:not([disabled])');
  await days.nth(3).click();
  await days.nth(7).click();
  await page.getByRole('button', { name: 'In 3 days' }).click();
  await page.getByRole('button', { name: 'Launch Venture' }).click();
  await expect(page).toHaveURL(/\/plan$/);
  // LAUNCH-04, LAUNCH-06: Max crew opt-ins first, then Share opens the computer's menu, led by Copy invite.
  await page.getByRole('button', { name: 'Invite your Crew' }).click();
  await page.getByRole('spinbutton', { name: 'Max crew opt-ins' }).fill('6');
  await expect(page.getByText('Saving to your account…')).toHaveCount(0);
  await page.waitForTimeout(1500);
  await expect(page.getByText('Saving to your account…')).toHaveCount(0);
  await page.getByRole('button', { name: 'Share', exact: true }).click();
  await page.getByRole('button', { name: 'Copy invite' }).click();
  await expect(page.getByText('Invite copied. Paste it into your group chat.')).toBeVisible();
  const invite = await page.evaluate(() => navigator.clipboard.readText());
  const link = invite.match(/https?:\/\/\S+\/invite\/[A-Za-z0-9]{16}(?=\s|$)/)?.[0];
  expect(invite).toMatch(/^https?:\/\/\S+\/invite\/[A-Za-z0-9]{16}$/);
  expect(link).toBeTruthy();

  const guestContext = await browser.newContext();
  const guest = await guestContext.newPage();
  await guest.goto(link!);
  await expect(guest.getByRole('img', { name: 'Cabin weekend', exact: true })).toBeVisible();
  await guest.getByLabel(/^Give .* your name$/).fill('Linda');
  const open = guest.locator('.crew-calendar button.mc-day');
  await open.nth(0).click();
  await open.nth(2).click();
  await guest.getByRole('button', { name: 'Send my answer' }).click();
  await expect(guest.getByText('Responding as')).toBeVisible();
  // CREW-02: reopening the link in the same browser restores the entry.
  await guest.reload();
  await expect(guest.getByText('Responding as')).toBeVisible();
  await expect(guest.getByText('Linda', { exact: true })).toBeVisible();

  // CREW-05 / CREW-09: the Planner sees Linda beside her answer, and the spots filled.
  await page.reload();
  await expect(page.locator('.board-cover')).toContainText('1 of 6 spots filled');
  await page.getByRole('link', { name: /, see who$/ }).click();
  await expect(page).toHaveURL(/\/who$/);
  await expect(page.getByText('1 of 6 spots filled')).toBeVisible();
  await expect(page.getByRole('listitem')).toContainText(/Linda · .+ work/);
  await page.getByRole('button', { name: 'Remove from Crew' }).click();
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(page.getByText('0 of 6 spots filled')).toBeVisible();
  // Her private link no longer reopens the entry; she can answer again with the shared link.
  await guest.reload();
  await expect(guest.getByRole('button', { name: 'Send my answer' })).toBeVisible();
  await expect(guest.getByText('Responding as')).toHaveCount(0);
  await guestContext.close();
});

test('DATE-04 / CREW-04 a guest RSVPs to a fixed date from the copied invite, changes it, and the Planner sees it on Who', async ({ page, browser, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const email = `planner-${Date.now()}@example.test`;
  await page.goto('./settings');
  await signInFromSettings(page, email);
  await page.goto('./new');
  await page.getByRole('textbox', { name: 'Destination, spot or vibe' }).fill('Holiday dinner');
  await page.getByRole('button', { name: 'Pick dates →', exact: true }).click();
  await page.getByRole('button', { name: /^set a date$/i }).click();
  // The months scroll; pick from next month, as a person paging forward would.
  await page.locator('.mc-month').nth(1).locator('button[aria-label^="Select "]:not([disabled])').nth(10).click();
  await page.getByRole('button', { name: 'Launch Venture' }).click();
  await expect(page).toHaveURL(/\/plan$/);
  // The share panel asks for Max crew opt-ins and fills in RSVP by; sharing saves both.
  await page.getByRole('button', { name: 'Invite your Crew' }).click();
  await page.getByRole('spinbutton', { name: 'Max crew opt-ins' }).fill('4');
  await page.getByRole('button', { name: 'Share', exact: true }).click();
  await page.getByRole('button', { name: 'Copy invite' }).click();
  await expect(page.getByText('Invite copied. Paste it into your group chat.')).toBeVisible();
  await page.waitForTimeout(1500);
  await expect(page.getByText('Saving to your account…')).toHaveCount(0);
  const invite = await page.evaluate(() => navigator.clipboard.readText());
  expect(invite).toMatch(/^https?:\/\/\S+\/invite\/[A-Za-z0-9]{16}$/);
  const link = invite.match(/https?:\/\/\S+\/invite\/[A-Za-z0-9]{16}(?=\s|$)/)?.[0];
  expect(link).toBeTruthy();

  const guestContext = await browser.newContext();
  const guest = await guestContext.newPage();
  await guest.goto(link!);
  await expect(guest.getByRole('img', { name: 'Holiday dinner', exact: true })).toBeVisible();
  // The card carries the date and RSVP by; the page isn't the departure screen.
  await expect(guest.getByText(/^RSVP\sby\s/)).toBeVisible();
  await expect(guest.getByText('This Venture has departed.')).toHaveCount(0);
  await expect(guest.getByRole('button', { name: 'Send my answer' })).toHaveCount(0);
  await guest.getByLabel(/^Give .* your name$/).fill('Linda');
  await guest.getByRole('button', { name: 'Count me in' }).click();
  await expect(guest.getByText('Responding as')).toBeVisible();
  // Reopening restores the RSVP; tapping the other answer changes it.
  await guest.reload();
  await expect(guest.getByRole('button', { name: 'Count me in', pressed: true })).toBeVisible();
  await guest.getByRole('button', { name: 'Can’t make it' }).click();
  await expect(guest.getByRole('button', { name: 'Can’t make it', pressed: true })).toBeVisible();
  await guest.reload();
  await expect(guest.getByRole('button', { name: 'Can’t make it', pressed: true })).toBeVisible();

  // D6 / CREW-01: once in, she sees what the Planner decided; logging in to keep it carries her answer over.
  await page.getByRole('button', { name: 'Add to the Venture', exact: true }).click();
  await page.getByRole('button', { name: 'Other', exact: true }).click();
  await page.getByLabel('Your answer').fill('Cookie swap');
  await page.getByRole('button', { name: 'Lock it in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Cookie swap' })).toBeVisible();
  await page.waitForTimeout(1500);
  await expect(page.getByText('Saving to your account…')).toHaveCount(0);
  await expect(guest.getByRole('heading', { name: 'The plan' })).toHaveCount(0);
  await guest.getByRole('button', { name: 'Count me in' }).click();
  await expect(guest.getByRole('heading', { name: 'The plan' })).toBeVisible();
  await expect(guest.getByText('Cookie swap')).toBeVisible();
  await guest.getByRole('link', { name: 'Log in or sign up' }).click();
  const linda = `linda-${Date.now()}@example.test`;
  await signIn(guest, linda, true, 'Linda');
  await expect(guest.getByRole('button', { name: 'Count me in', pressed: true })).toBeVisible();
  await expect(guest.getByRole('button', { name: /private link/ })).toHaveCount(0);
  const phone = await (await browser.newContext()).newPage();
  await phone.goto(link!);
  await phone.getByRole('link', { name: 'Log in or sign up' }).click();
  await phone.waitForTimeout(CODE_GAP_MS);
  await signIn(phone, linda, false);
  await expect(phone.getByRole('button', { name: 'Count me in', pressed: true })).toBeVisible();
  await expect(phone.getByText('Cookie swap')).toBeVisible();
  await phone.context().close();

  // CREW-03 / BOARD-02 / BOARD-06: she asks to help plan, the Planner approves, and her idea joins the plan at its time.
  await guest.getByRole('button', { name: 'Ask to help plan' }).click();
  await expect(guest.getByText('You asked to help plan.')).toBeVisible();
  await page.reload();
  await page.getByRole('link', { name: 'Linda wants to help plan' }).click();
  await page.getByRole('button', { name: 'Approve Linda' }).click();
  await expect(page.getByRole('checkbox', { name: 'Linda can add ideas' })).toBeChecked();
  await guest.reload();
  await guest.getByRole('button', { name: /^Add an idea/ }).first().click();
  await guest.getByLabel('Your idea').fill('Carol singing');
  await guest.getByRole('button', { name: 'Evening', exact: true }).click();
  await guest.getByRole('button', { name: 'Add idea', exact: true }).click();
  await expect(guest.getByText('Your idea', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Plan Board' }).first().click();
  await page.getByRole('article', { name: 'Linda’s idea: Carol singing' }).getByRole('button', { name: 'Add to the plan' }).click();
  await expect(page.getByRole('article', { name: 'Carol singing', exact: true })).toBeVisible();
  await page.waitForTimeout(1500);
  await expect(page.getByText('Saving to your account…')).toHaveCount(0);
  await guest.reload();
  // The part of the day came with the idea the Planner added, so the day now shows it.
  await expect(guest.getByRole('heading', { name: 'Evening' })).toBeVisible();
  await expect(guest.getByText('Carol singing')).toBeVisible();
  await expect(guest.getByText('Your idea', { exact: true })).toHaveCount(0);
  await guest.getByRole('button', { name: 'Can’t make it' }).click();
  await expect(guest.getByRole('heading', { name: 'The plan' })).toHaveCount(0);

  // Can't make it still takes a spot; Who shows the RSVP and the attendance apart from spots.
  await page.reload();
  await page.getByRole('link', { name: /, see who$/ }).click();
  await expect(page.getByText('1 of 4 spots filled')).toBeVisible();
  await expect(page.getByText('0 going · 1 can’t make it')).toBeVisible();
  await expect(page.locator('.who-row')).toContainText('Linda · Can’t make it');
  await guestContext.close();
});

test('DATE-03 the Planner changes a fixed date: RSVPs go back to pending and Let your Crew know shares the new date', async ({ page, browser, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const email = `planner-${Date.now()}@example.test`;
  await page.goto('./settings');
  await signInFromSettings(page, email);
  await page.goto('./new');
  await page.getByRole('textbox', { name: 'Destination, spot or vibe' }).fill('Lake dinner');
  await page.getByRole('button', { name: 'Pick dates →', exact: true }).click();
  await page.getByRole('button', { name: /^set a date$/i }).click();
  await page.locator('.mc-month').nth(1).locator('button[aria-label^="Select "]:not([disabled])').nth(10).click();
  await page.getByRole('button', { name: 'Launch Venture' }).click();
  await expect(page).toHaveURL(/\/plan$/);
  await page.getByRole('button', { name: 'Invite your Crew' }).click();
  await page.getByRole('spinbutton', { name: 'Max crew opt-ins' }).fill('4');
  await page.getByRole('button', { name: 'Share', exact: true }).click();
  await page.getByRole('button', { name: 'Copy invite' }).click();
  await expect(page.getByText('Invite copied. Paste it into your group chat.')).toBeVisible();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link).toMatch(/^https?:\/\/\S+\/invite\/[A-Za-z0-9]{16}$/);

  const guestContext = await browser.newContext();
  const guest = await guestContext.newPage();
  await guest.goto(link);
  await guest.getByLabel(/^Give .* your name$/).fill('Linda');
  await guest.getByRole('button', { name: 'Count me in' }).click();
  await expect(guest.getByText('Responding as')).toBeVisible();

  // One panel: the new date, a new RSVP by and the warning; the save resets the RSVP in the database.
  await page.reload();
  await page.getByRole('button', { name: 'Change the date' }).click();
  await expect(page.getByText('1 person has answered. When you save, everyone is asked to RSVP again.')).toHaveCount(0);
  await page.locator('.change-date .mc-month').nth(0).locator('button[aria-label^="Select "]:not([disabled]):not(.was)').nth(14).click();
  await expect(page.getByText('1 person has answered. When you save, everyone is asked to RSVP again.')).toBeVisible();
  await expect(page.getByLabel(/RSVP by/)).toHaveValue(/^\d{4}-\d{2}-\d{2}$/);
  await page.getByRole('button', { name: 'Save new date' }).click();
  await expect(page.getByRole('heading', { name: 'Let your Crew know' })).toBeVisible();
  const message = (await page.getByLabel('Your message').textContent()) ?? '';
  expect(message).toMatch(/^Lake dinner has a new date: .+\. Count you in\? Respond by .+\.$/);
  await page.getByRole('button', { name: 'Share', exact: true }).first().click();
  await page.getByRole('button', { name: 'Copy invite' }).first().click();
  await expect(page.getByRole('heading', { name: 'Let your Crew know' })).toHaveCount(0);
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`${message}\n${link}`);

  await guest.reload();
  await expect(guest.getByRole('button', { name: 'Count me in', pressed: false })).toBeVisible();
  await expect(guest.getByRole('button', { name: 'Can’t make it', pressed: false })).toBeVisible();
  await page.getByRole('link', { name: /, see who$/ }).click();
  await expect(page.locator('.who-row')).toContainText('Linda · No answer yet');
  await expect(page.getByText('1 of 4 spots filled')).toBeVisible();
  await guestContext.close();
});

test('DATE-03 / DATE-04 the Planner locks a stretch, shares the date, and the guest RSVPs from the original link, and so does someone new; after RSVP by, a latecomer asks and is let in', async ({ page, browser, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const email = `planner-${Date.now()}@example.test`;
  await page.goto('./settings');
  await signInFromSettings(page, email);
  await page.goto('./new');
  await page.getByRole('textbox', { name: 'Destination, spot or vibe' }).fill('Lake days');
  await page.getByRole('button', { name: 'Pick dates →', exact: true }).click();
  await page.getByRole('button', { name: /^set for date decision$/i }).click();
  await page.getByRole('button', { name: 'One day or evening' }).click();
  const days = page.locator('.proposal-calendar .mc-month').nth(1).locator('button.mc-day:not([disabled])');
  await days.nth(13).click();
  await days.nth(15).click();
  await page.getByRole('button', { name: 'In 3 days' }).click();
  await page.getByRole('button', { name: 'Launch Venture' }).click();
  await expect(page).toHaveURL(/\/plan$/);
  await page.getByRole('button', { name: 'Invite your Crew' }).click();
  await page.getByRole('spinbutton', { name: 'Max crew opt-ins' }).fill('4');
  await page.getByRole('button', { name: 'Share', exact: true }).click();
  await page.getByRole('button', { name: 'Copy invite' }).click();
  await expect(page.getByText('Invite copied. Paste it into your group chat.')).toBeVisible();
  const link = await page.evaluate(() => navigator.clipboard.readText());

  const guestContext = await browser.newContext();
  const guest = await guestContext.newPage();
  await guest.goto(link);
  await guest.getByLabel(/^Give .* your name$/).fill('Linda');
  // A single day is two taps on it.
  const second = guest.locator('.crew-calendar button.mc-day').nth(1);
  await second.click();
  await second.click();
  await guest.getByRole('button', { name: 'Send my answer' }).click();
  await expect(guest.getByText('Responding as')).toBeVisible();

  // The board names the best day, already chosen on Review dates: RSVP by is filled in, and the board follows only after the save.
  await page.reload();
  await page.getByRole('link', { name: /works for Linda$/ }).click();
  await page.getByRole('button', { name: /^Lock / }).click();
  await expect(page.locator('.lock-date').getByText('1 can make it')).toBeVisible();
  await expect(page.getByLabel(/RSVP by/)).toHaveValue(/^\d{4}-\d{2}-\d{2}$/);
  await page.locator('.lock-date').getByRole('button', { name: /^Lock / }).click();
  await expect(page).toHaveURL(/\/plan$/);
  await expect(page.getByRole('img', { name: /^Venture card preview: .*set\. RSVP by / })).toBeVisible();
  await page.getByRole('button', { name: 'Share the date' }).click();
  await page.getByRole('button', { name: 'Copy invite' }).click();
  await expect(page.getByRole('button', { name: 'Share again' })).toBeVisible();
  // The original group link.
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(link);

  // The guest's page was still open on the calendar: saving there shows the locked date instead.
  await guest.getByRole('button', { name: 'None of these work' }).click();
  await expect(guest.getByText(/locked the date, so your new days weren’t saved/)).toBeVisible();
  await guest.getByRole('button', { name: 'Count me in' }).click();
  await expect(guest.getByRole('button', { name: 'Count me in', pressed: true })).toBeVisible();
  await guest.reload();
  await expect(guest.getByRole('button', { name: 'Count me in', pressed: true })).toBeVisible();

  const newcomerContext = await browser.newContext();
  const newcomer = await newcomerContext.newPage();
  await newcomer.goto(link);
  // Someone new with the link only needs to know the date is settled: they RSVP without asking.
  await expect(newcomer.getByRole('heading', { name: 'Can you make it?' })).toBeVisible();
  await expect(newcomer.getByText(/The date is already locked in for/)).toBeVisible();
  // SHOT newcomer 1-locked
  const quick = await (await browser.newContext()).newPage();
  await quick.goto(link);
  await quick.getByLabel(/^Give .* your name$/).fill('Omar');
  await quick.getByRole('button', { name: 'Count me in' }).click();
  await expect(quick.getByRole('button', { name: 'Count me in', pressed: true })).toBeVisible();
  await quick.context().close();
  // Once RSVP by passes they're too late: they log in, which asks, and only Let in opens it to them (CREW-04).
  passRsvpBy(link);
  await newcomer.reload();
  await expect(newcomer.getByRole('heading', { name: 'You missed the RSVP.' })).toBeVisible();
  // SHOT newcomer 2-late
  await newcomer.getByRole('link', { name: 'Log in or sign up with email' }).click();
  await signIn(newcomer, `priya-${Date.now()}@example.test`, true, 'Priya');
  await expect(newcomer.getByRole('heading', { name: 'You asked to join.' })).toBeVisible();
  await expect(newcomer.getByRole('button', { name: 'Count me in' })).toHaveCount(0);
  // SHOT newcomer 4-asked
  await page.reload();
  await expect(page.getByText('Priya asked to join.')).toBeVisible();
  // SHOT page 5-board
  await page.getByRole('button', { name: 'Let Priya in' }).click();
  await expect(page.getByText(/^You let Priya in\./)).toBeVisible();
  // SHOT page 4-let-in
  await newcomer.reload();
  await expect(newcomer.getByText(/ let you in\.$/)).toBeVisible();
  // SHOT newcomer 6-answer
  await newcomer.getByRole('button', { name: 'Count me in' }).click();
  await expect(newcomer.getByRole('button', { name: 'Count me in', pressed: true })).toBeVisible();
  await newcomerContext.close();

  await page.reload();
  await page.getByRole('link', { name: /, see who$/ }).click();
  await expect(page.getByText('Shared', { exact: true })).toBeVisible();
  await expect(page.locator('.who-row', { hasText: 'Linda' })).toContainText('Linda · Going');
  await expect(page.locator('.who-row', { hasText: 'Priya' })).toContainText('Priya · Going');
  await expect(page.getByText('3 going · 0 can’t make it')).toBeVisible();
  await guestContext.close();
});

test('DATE-03 / CREW-04 a date locked before anyone answers opens like a fixed date: a newcomer joins from the invite', async ({ page, browser, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('./settings');
  await signInFromSettings(page, `planner-${Date.now()}@example.test`);
  await page.goto('./new');
  await page.getByRole('textbox', { name: 'Destination, spot or vibe' }).fill('Quiet cove');
  await page.getByRole('button', { name: 'Pick dates →', exact: true }).click();
  await page.getByRole('button', { name: /^set for date decision$/i }).click();
  await page.getByRole('button', { name: 'One day or evening' }).click();
  const days = page.locator('.proposal-calendar .mc-month').nth(1).locator('button.mc-day:not([disabled])');
  await days.nth(13).click();
  await days.nth(15).click();
  await page.getByRole('button', { name: 'In 3 days' }).click();
  await page.getByRole('button', { name: 'Launch Venture' }).click();
  await expect(page).toHaveURL(/\/plan$/);

  await page.getByRole('link', { name: 'Review dates', exact: true }).click();
  await page.locator('.day-counts button.mc-day').first().click();
  await page.getByRole('button', { name: /^Lock / }).click();
  await expect(page.getByText('No one has answered yet, so people can still join from your link and RSVP to this date.')).toBeVisible();
  await page.locator('.lock-date').getByRole('button', { name: /^Lock / }).click();
  await expect(page).toHaveURL(/\/plan$/);
  await page.reload();
  await page.getByRole('button', { name: 'Invite your Crew' }).click();
  await page.getByRole('spinbutton', { name: 'Max crew opt-ins' }).fill('4');
  await page.getByRole('button', { name: 'Share', exact: true }).click();
  await page.getByRole('button', { name: 'Copy invite' }).click();
  await expect(page.getByText('Invite copied. Paste it into your group chat.')).toBeVisible();
  const link = await page.evaluate(() => navigator.clipboard.readText());

  for (const name of ['Noor', 'Theo']) {
    const guestContext = await browser.newContext();
    const guest = await guestContext.newPage();
    await guest.goto(link);
    await guest.getByLabel(/^Give .* your name$/).fill(name);
    await guest.getByRole('button', { name: 'Count me in' }).click();
    await expect(guest.getByText('Responding as')).toBeVisible();
    await guestContext.close();
  }
  await page.reload();
  await page.getByRole('link', { name: /, see who$/ }).click();
  await expect(page.getByText('2 of 4 spots filled')).toBeVisible();
  await expect(page.locator('.who-row').first()).toContainText('Noor · Going');
});

/** Moves a Venture's RSVP by into the past, because a test can't wait days for it. */
function passRsvpBy(inviteLink: string) {
  const token = /\/invite\/([A-Za-z0-9]{16})$/.exec(inviteLink)?.[1];
  if (!token) throw new Error(`No group token in ${inviteLink}`);
  execFileSync('docker', ['exec', 'supabase_db_orivoir', 'psql', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1', '-c',
    `update public.ventures set rsvp_by = now() - interval '1 minute' where group_token = '${token}'`]);
}

/** A Venture for four whose date locks after Linda and Marcus answer as guests. The Planner ends on the Plan Board. */
async function lockedWithTwoGuests(page: Page, browser: Browser, context: BrowserContext) {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('./settings');
  await signInFromSettings(page, `planner-${Date.now()}@example.test`);
  await page.goto('./new');
  await page.getByRole('textbox', { name: 'Destination, spot or vibe' }).fill('Lake days');
  await page.getByRole('button', { name: 'Pick dates →', exact: true }).click();
  await page.getByRole('button', { name: /^set for date decision$/i }).click();
  await page.getByRole('button', { name: 'One day or evening' }).click();
  const days = page.locator('.proposal-calendar .mc-month').nth(1).locator('button.mc-day:not([disabled])');
  await days.nth(13).click();
  await days.nth(15).click();
  await page.getByRole('button', { name: 'In 3 days' }).click();
  await page.getByRole('button', { name: 'Launch Venture' }).click();
  await expect(page).toHaveURL(/\/plan$/);
  await page.getByRole('button', { name: 'Invite your Crew' }).click();
  await page.getByRole('spinbutton', { name: 'Max crew opt-ins' }).fill('4');
  await page.getByRole('button', { name: 'Share', exact: true }).click();
  await page.getByRole('button', { name: 'Copy invite' }).click();
  await expect(page.getByText('Invite copied. Paste it into your group chat.')).toBeVisible();
  const link = await page.evaluate(() => navigator.clipboard.readText());

  const guests: Record<string, Page> = {};
  for (const name of ['Linda', 'Marcus']) {
    const guest = await (await browser.newContext()).newPage();
    await guest.goto(link);
    await guest.getByLabel(/^Give .* your name$/).fill(name);
    const second = guest.locator('.crew-calendar button.mc-day').nth(1);
    await second.click();
    await second.click();
    await guest.getByRole('button', { name: 'Send my answer' }).click();
    await expect(guest.getByText('Responding as')).toBeVisible();
    guests[name] = guest;
  }
  await page.reload();
  await page.getByRole('link', { name: /works for both$/ }).click();
  await page.getByRole('button', { name: /^Lock / }).click();
  await page.locator('.lock-date').getByRole('button', { name: /^Lock / }).click();
  await expect(page).toHaveURL(/\/plan$/);
  return { link, guests };
}

test('CREW-08 someone who misses RSVP by shows as Didn’t respond, and Let back in lets them RSVP from the same link', async ({ page, browser, context }) => {
  const { link, guests } = await lockedWithTwoGuests(page, browser, context);
  await guests.Linda.reload();
  await guests.Linda.getByRole('button', { name: 'Count me in' }).click();
  await expect(guests.Linda.getByRole('button', { name: 'Count me in', pressed: true })).toBeVisible();
  await guests.Marcus.reload();
  await expect(guests.Marcus.getByRole('button', { name: 'Count me in' })).toBeVisible();

  passRsvpBy(link);
  // Marcus still has the page open, and taps too late.
  await guests.Marcus.getByRole('button', { name: 'Count me in' }).click();
  await expect(guests.Marcus.getByRole('heading', { name: 'You missed the RSVP.' })).toBeVisible();
  await guests.Marcus.reload();
  await expect(guests.Marcus.getByText(/^Want back in\? Log in or sign up, and we’ll ask .+ to let you back in\.$/)).toBeVisible();

  await page.reload();
  await page.getByRole('link', { name: /, see who$/ }).click();
  await expect(page.getByText('1 of 4 spots filled')).toBeVisible();
  const marcus = page.locator('.who-row', { hasText: 'Marcus' });
  await expect(marcus).toContainText('Marcus · Didn’t respond');
  await marcus.getByRole('button', { name: 'Let Marcus back in' }).click();
  await expect(page.getByText('2 of 4 spots filled')).toBeVisible();
  await expect(marcus).toContainText('Marcus · No answer yet');

  await guests.Marcus.reload();
  await expect(guests.Marcus.getByText(/ let you back in\. You can answer until it starts\.$/)).toBeVisible();
  await guests.Marcus.getByRole('button', { name: 'Count me in' }).click();
  await expect(guests.Marcus.getByRole('button', { name: 'Count me in', pressed: true })).toBeVisible();
  await page.reload();
  await expect(marcus).toContainText('Marcus · Going');
  for (const guest of Object.values(guests)) await guest.context().close();
});

test('CREW-04 / CREW-05 a visitor to a full Venture logs in to ask for a spot, the Planner makes room, and only that person gets in from the same link', async ({ page, browser, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('./settings');
  await signInFromSettings(page, `planner-${Date.now()}@example.test`);
  await page.goto('./new');
  await page.getByRole('textbox', { name: 'Destination, spot or vibe' }).fill('Dim Sum');
  await page.getByRole('button', { name: 'Pick dates →', exact: true }).click();
  await page.getByRole('button', { name: /^set a date$/i }).click();
  await page.locator('.mc-month').nth(1).locator('button[aria-label^="Select "]:not([disabled])').nth(10).click();
  await page.getByRole('button', { name: 'Launch Venture' }).click();
  await expect(page).toHaveURL(/\/plan$/);
  await page.getByRole('button', { name: 'Invite your Crew' }).click();
  await page.getByRole('spinbutton', { name: 'Max crew opt-ins' }).fill('1');
  await page.getByRole('button', { name: 'Share', exact: true }).click();
  await page.getByRole('button', { name: 'Copy invite' }).click();
  await expect(page.getByText('Invite copied. Paste it into your group chat.')).toBeVisible();
  await page.waitForTimeout(1500);
  await expect(page.getByText('Saving to your account…')).toHaveCount(0);
  const link = await page.evaluate(() => navigator.clipboard.readText());
  const visit = async () => {
    const guest = await (await browser.newContext()).newPage();
    await guest.goto(link);
    return guest;
  };

  // Cora answers with an account and takes the only spot.
  const coraEmail = `cora-${Date.now()}@example.test`;
  const cora = await visit();
  await cora.getByRole('link', { name: 'Log in or sign up' }).click();
  await signIn(cora, coraEmail);
  await cora.getByRole('button', { name: 'Count me in' }).click();
  await expect(cora.getByText('Responding as')).toBeVisible();

  // Priya finds it full and asks. Coming back before the Planner answers says the same thing.
  const priya = await visit();
  await expect(priya.getByRole('heading', { name: 'This Venture is full.' })).toBeVisible();
  await expect(priya.getByText('The only spot is filled.')).toBeVisible();
  // SHOT priya 1-full
  await priya.getByRole('link', { name: 'Log in or sign up with email' }).click();
  await signIn(priya, `priya-${Date.now()}@example.test`, true, 'Priya');
  // Without an email key nothing is sent, so the page doesn't say the Planner was notified.
  await expect(priya.getByRole('heading', { name: 'You asked to join.' })).toBeVisible();
  await expect(priya.getByText(/has been notified/)).toHaveCount(0);
  // With one, it does (the database tests check the email itself), and she can choose to hear back.
  execFileSync('docker', ['exec', 'supabase_db_orivoir', 'psql', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1', '-c',
    `update public.spot_requests r set planner_emailed = true from public.ventures v where v.id = r.venture_id and v.group_token = '${new URL(link).pathname.split('/').pop()}'`]);
  await priya.reload();
  await expect(priya.getByText(/has been notified\.$/)).toBeVisible();
  // SHOT priya 2-notified
  await priya.getByRole('button', { name: 'Email me if there’s room' }).click();
  await expect(priya.getByText(/^We’ll email priya-.* makes room\.$/)).toBeVisible();
  // SHOT priya 3-email-me

  // On a new device, Cora logs in from the full screen and is back at her answer (CREW-02).
  const coraAgain = await visit();
  await coraAgain.getByRole('link', { name: 'Log in or sign up with email' }).click();
  await signIn(coraAgain, coraEmail, false);
  await expect(coraAgain.getByRole('button', { name: 'Count me in', pressed: true })).toBeVisible();

  // The Planner's own link knows them and opens the Plan Board, where Priya is waiting.
  await page.goto(link);
  await expect(page.getByRole('heading', { name: 'This Venture is full.' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ask for a spot' })).toHaveCount(0);
  // SHOT page 3-planner-own-link
  await page.getByRole('link', { name: 'Open Plan Board' }).click();
  await expect(page).toHaveURL(/\/plan$/);
  await expect(page.getByText('Priya asked to join.')).toBeVisible();
  // SHOT page 4-board-asked
  await page.getByRole('button', { name: 'Make room for Priya' }).click();
  await expect(page.getByText(/^There’s room for Priya now\./)).toBeVisible();
  await expect(page.locator('.board-cover')).toContainText('1 of 2 spots filled');
  // SHOT page 5-board-made
  // The new limit survives the board's own autosave and a reload.
  await page.waitForTimeout(1500);
  await page.reload();
  await expect(page.locator('.board-cover')).toContainText('1 of 2 spots filled');

  // The spot is Priya's: someone else with the link still finds the Venture full.
  const omar = await visit();
  await expect(omar.getByRole('heading', { name: 'This Venture is full.' })).toBeVisible();
  await priya.reload();
  await expect(priya.getByText('There’s room for you.')).toBeVisible();
  // SHOT priya 6-room
  await priya.getByRole('button', { name: 'Count me in' }).click();
  await expect(priya.getByText('Responding as')).toBeVisible();

  await page.reload();
  await page.getByRole('link', { name: /, see who$/ }).click();
  await expect(page.getByText('2 of 2 spots filled')).toBeVisible();
  await expect(page.locator('.who-row', { hasText: 'Priya' })).toContainText('Priya · Going');
  await expect(page.getByLabel('Asking for a spot')).toHaveCount(0);
  await omar.getByRole('link', { name: 'Log in or sign up with email' }).click();
  await signIn(omar, `omar-${Date.now()}@example.test`, true, 'Omar');
  await expect(omar.getByRole('heading', { name: 'You asked to join.' })).toBeVisible();
  await page.reload();
  await expect(page.getByText('Omar asked to join.')).toBeVisible();
  // SHOT page 7-who
  for (const guest of [cora, coraAgain, priya, omar]) await guest.context().close();
});

test('CREW-08 / CREW-05 someone who missed RSVP by asks to come back, and both people see it on Home', async ({ page, browser, context }) => {
  const { link, guests: { Linda, Marcus } } = await lockedWithTwoGuests(page, browser, context);
  await Linda.context().close();
  passRsvpBy(link);
  await Marcus.reload();
  await expect(Marcus.getByRole('heading', { name: 'You missed the RSVP.' })).toBeVisible();
  // SHOT Marcus 1-missed
  await Marcus.getByRole('link', { name: 'Log in or sign up with email' }).click();
  await signIn(Marcus, `marcus-${Date.now()}@example.test`, true, 'Marcus Lee');
  await expect(Marcus.getByRole('heading', { name: 'You asked to come back.' })).toBeVisible();
  // Without an email key nothing is sent; with one, the page says so (the database tests check the email).
  await expect(Marcus.getByText(/has been notified/)).toHaveCount(0);
  execFileSync('docker', ['exec', 'supabase_db_orivoir', 'psql', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1', '-c',
    `update public.spot_requests r set planner_emailed = true from public.ventures v where v.id = r.venture_id and v.group_token = '${new URL(link).pathname.split('/').pop()}'`]);
  await Marcus.reload();
  await expect(Marcus.getByText(/has been notified\.$/)).toBeVisible();
  // SHOT Marcus 2-notified

  // The Planner opens ifcancan and sees it on Home, by the name Marcus answered with.
  await page.goto('./');
  await expect(page.getByRole('link', { name: 'Home, 1 waiting on you' }).first()).toBeVisible();
  await expect(page.getByText('Marcus asked to come back to Lake days.')).toBeVisible();
  // SHOT page 3-home-planner
  await page.getByRole('link', { name: 'Review requests for Lake days' }).click();
  await expect(page.getByText('Marcus missed RSVP by and asked to come back.')).toBeVisible();
  // SHOT page 4-board
  await page.getByRole('button', { name: 'Let Marcus back in' }).click();
  await expect(page.getByText(/^Marcus is back in\./)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Home', exact: true }).first()).toBeVisible();
  // SHOT page 5-board-back

  // Marcus opens ifcancan, not the link, and answers from there.
  await Marcus.goto('./');
  await expect(Marcus.getByText(/ let you back into Lake days\.$/)).toBeVisible();
  // SHOT Marcus 6-home-marcus
  await Marcus.getByRole('link', { name: 'Answer the invitation to Lake days' }).click();
  await expect(Marcus.getByText(/ let you back in\. You can answer until it starts\.$/)).toBeVisible();
  await Marcus.getByRole('button', { name: 'Count me in' }).click();
  await expect(Marcus.getByRole('button', { name: 'Count me in', pressed: true })).toBeVisible();
  await Marcus.goto('./');
  await expect(Marcus.getByRole('link', { name: 'Plan something' }).first()).toBeVisible();
  await expect(Marcus.getByLabel('Waiting on you')).toHaveCount(0);
  await Marcus.context().close();
});

/** An upright photo with a made-up camera note where a phone writes its location. */
async function phonePhoto(page: Page) {
  const jpeg = await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 900;
    canvas.height = 1200;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#d8703f';
    ctx.fillRect(0, 0, 900, 600);
    ctx.fillStyle = '#2f6f8f';
    ctx.fillRect(0, 600, 900, 600);
    const blob = await new Promise<Blob>((resolve) => canvas.toBlob((b) => resolve(b!), 'image/jpeg'));
    return Array.from(new Uint8Array(await blob.arrayBuffer()));
  });
  const note = Buffer.from('SECRET-LOCATION');
  const buffer = Buffer.concat([Buffer.from(jpeg.slice(0, 2)), Buffer.from([0xff, 0xe1, 0, note.length + 2]), note, Buffer.from(jpeg.slice(2))]);
  return { name: 'crew.jpg', mimeType: 'image/jpeg', buffer };
}

test('CREW-07 the Planner adds a photo to the card without its location, the group link shows it, and removing it deletes the files', async ({ page, browser }) => {
  const email = `photo-${Date.now()}@example.test`;
  let key = '';
  page.on('request', (r) => { key ||= r.headers().apikey ?? ''; });
  const sql = (query: string) => execFileSync('docker', ['exec', 'supabase_db_orivoir', 'psql', '-U', 'postgres', '-tA', '-c', query]).toString().trim();
  await draftToLaunch(page);
  await page.getByRole('button', { name: 'Launch Venture' }).click();
  await signIn(page, email);
  await page.getByRole('button', { name: 'Launch Venture' }).click();
  await expect(page.getByRole('button', { name: 'Add a photo' })).toBeVisible();

  await page.getByLabel('Choose a photo').setInputFiles(await phonePhoto(page));
  await expect(page.getByText('Anyone with the link can see this photo. Please leave out children and home addresses.')).toBeVisible();
  await page.getByRole('slider', { name: 'Move' }).fill('0');
  await page.getByRole('button', { name: 'Add photo' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const image = page.locator('.board-cover .venture-slide image');
  await expect(image).toHaveAttribute('href', /\/storage\/v1\/object\/sign\/venture-photos\//);
  await expect(page.getByRole('button', { name: 'Photo', exact: true })).toBeFocused();
  const signed = (await image.getAttribute('href'))!;
  const file = Buffer.from(await (await fetch(signed)).arrayBuffer());
  expect(file.includes('SECRET-LOCATION')).toBe(false);

  // What the Worker does for the group link (src/worker/invite.ts): the link in a header opens this photo alone.
  await page.getByRole('button', { name: 'Invite your Crew' }).click();
  await page.getByLabel('Max crew opt-ins').fill('4');
  const [path] = /[^/]+\/[^/]+\/[^/?]+\.jpg/.exec(signed)!;
  const { origin } = new URL(signed);
  const token = sql(`select group_token from public.ventures where photo_path = '${path}'`);
  const open = (name: string, link?: string) => fetch(`${origin}/storage/v1/object/authenticated/venture-photos/${name}`, {
    headers: { apikey: key, ...(link ? { 'x-invitation-token': link } : {}) },
  });
  expect((await open(path, token)).status).toBe(200);
  expect((await open(path)).status).toBeGreaterThanOrEqual(400);
  expect((await open(path, 'not-the-link')).status).toBeGreaterThanOrEqual(400);
  expect((await open(path.replace('.jpg', '-full.jpg'), token)).status).toBeGreaterThanOrEqual(400);

  // A guest's invitation shows it. This test's server has no Worker, so its part is answered here.
  const guest = await (await browser.newContext()).newPage();
  await guest.route('**/invite/*/photo.jpg*', async (route) => {
    const res = await open(path, token);
    await route.fulfill({ status: res.status, contentType: 'image/jpeg', body: Buffer.from(await res.arrayBuffer()) });
  });
  await guest.goto(`./invite/${token}`);
  await expect(guest.locator('.invite-asked image')).toHaveAttribute('href', /\/photo\.jpg\?v=/);

  // Move opens the whole photo again.
  await page.getByRole('button', { name: 'Photo', exact: true }).click();
  await expect(page.getByRole('slider', { name: 'Move' })).toHaveValue('0');
  await page.getByRole('slider', { name: 'Move' }).fill('100');
  await page.getByRole('button', { name: 'Save photo' }).click();
  await expect(image).not.toHaveAttribute('href', signed);
  await expect.poll(() => sql(`select count(*) from storage.objects where name like '${path.replace(/[^/]+$/, '')}%'`)).toBe('2');

  await page.getByRole('button', { name: 'Photo', exact: true }).click();
  await page.getByRole('button', { name: 'Remove photo' }).click();
  await page.getByRole('button', { name: 'Remove photo' }).click();
  await expect(page.getByRole('button', { name: 'Add a photo' })).toBeVisible();
  await expect.poll(() => sql(`select count(*) from storage.objects where name like '${path.replace(/[^/]+$/, '')}%'`)).toBe('0');
});

test('LAUNCH-01 a photo added before log in waits in the browser without its location, and is on the card after launch', async ({ page }) => {
  await page.goto('./new');
  await page.getByLabel('Destination, spot or vibe').fill('Moms House');
  await page.getByLabel('Choose a photo').setInputFiles(await phonePhoto(page));
  await page.getByRole('button', { name: 'Add photo' }).click();
  await expect(page.getByRole('img', { name: 'Your photo on the card' })).toBeVisible();
  await page.getByRole('button', { name: 'Pick dates →' }).click();
  await page.getByRole('button', { name: 'Launch Venture' }).click();
  await expect(page.getByRole('heading', { name: 'Log in or sign up' })).toBeVisible();
  const waiting = () => page.evaluate(() => new Promise<string[]>((resolve, reject) => {
    const opening = indexedDB.open('atlas:draft-photo', 1);
    opening.onerror = () => reject(opening.error);
    opening.onsuccess = () => {
      const all = opening.result.transaction('photo').objectStore('photo').getAll();
      all.onsuccess = () => {
        opening.result.close();
        resolve(all.result.map((row: { bytes: ArrayBuffer }) => new TextDecoder('latin1').decode(row.bytes)));
      };
    };
  }));
  const [kept] = await waiting();
  expect(kept.length).toBeGreaterThan(1000);
  expect(kept).not.toContain('SECRET-LOCATION');
  // Continue with Google leaves the page, so the photo must outlive it.
  await page.reload();
  await signIn(page, `draft-photo-${Date.now()}@example.test`);
  await page.getByRole('button', { name: 'Launch Venture' }).click();
  await expect(page.locator('.board-cover .venture-slide image')).toHaveAttribute('href', /\/storage\/v1\/object\/sign\/venture-photos\//);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect.poll(waiting).toEqual([]);
});

test('CREW-13 the Planner cancels a Venture, and the group link says so to someone who had answered', async ({ page, browser, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('./settings');
  await signInFromSettings(page, `cancel-${Date.now()}@example.test`);
  await page.goto('./new');
  await page.getByRole('textbox', { name: 'Destination, spot or vibe' }).fill('Dawn patrol');
  await page.getByRole('button', { name: 'Pick dates →', exact: true }).click();
  await page.getByRole('button', { name: /^set a date$/i }).click();
  await page.locator('.mc-month').nth(1).locator('button[aria-label^="Select "]:not([disabled])').nth(10).click();
  await page.getByRole('button', { name: 'Launch Venture' }).click();
  await page.getByRole('button', { name: 'Invite your Crew' }).click();
  await page.getByRole('spinbutton', { name: 'Max crew opt-ins' }).fill('4');
  await page.getByRole('button', { name: 'Share', exact: true }).click();
  await page.getByRole('button', { name: 'Copy invite' }).click();
  await expect(page.getByText('Invite copied. Paste it into your group chat.')).toBeVisible();
  const link = await page.evaluate(() => navigator.clipboard.readText());

  // Linda answers, and keeps the page open.
  const linda = await (await browser.newContext()).newPage();
  await linda.goto(link);
  await linda.getByLabel(/^Give .* your name$/).fill('Linda');
  await linda.getByRole('button', { name: 'Count me in' }).click();
  await expect(linda.getByText('Responding as')).toBeVisible();

  await page.getByRole('link', { name: 'Edit Venture' }).click();
  await page.getByRole('button', { name: 'Cancel Venture' }).click();
  await expect(page.getByRole('heading', { name: 'Cancel this Venture?' })).toBeFocused();
  await page.getByRole('button', { name: 'Cancel Venture' }).click();
  await expect(page.getByRole('heading', { name: 'Let your Crew know' })).toBeFocused();
  await page.getByRole('button', { name: 'Share', exact: true }).click();
  await page.getByRole('button', { name: 'Copy message' }).click();
  await expect(page.getByText('Not shared yet')).toHaveCount(0);
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`Sorry, Dawn patrol is cancelled.\n${link}`);
  await expect(page.getByRole('heading', { name: 'Let your Crew know' })).toHaveCount(0);

  // The account holds it: still cancelled, still read-only, with nothing left to share.
  await page.waitForTimeout(1500);
  await page.reload();
  await expect(page.getByRole('img', { name: /Dawn patrol\. Cancelled$/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Let your Crew know' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Add to the Venture/ })).toHaveCount(0);

  // Linda's open page learns it when she changes her answer, and so does anyone opening the link.
  await linda.getByRole('button', { name: 'Can’t make it' }).click();
  await expect(linda.getByRole('heading', { name: 'Dawn patrol was cancelled.' })).toBeVisible();
  await linda.reload();
  await expect(linda.getByText(/cancelled it\. It was set for/)).toBeVisible();
  // All that's left is deleting her own answer (CREW-15).
  await expect(linda.getByRole('button')).toHaveText(['Delete my answer']);
  await linda.context().close();
});
