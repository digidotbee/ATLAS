import { expect, test, type Page } from '@playwright/test';
import { blankCandidate, createTrip, emptyData } from '../src/domain/factory';

async function openDinner(page: Page, width: number) {
  await page.setViewportSize({ width, height: 800 });
  await page.goto('./');
  const trip = createTrip({
    name: 'Saturday dinner', destination: 'Saturday dinner', region: '', timeZone: 'UTC',
    currency: 'USD', budgetTotal: null, adults: 3, children: 0, flexibility: '',
    dateOptions: [{ label: '', start: '2030-06-15', end: '2030-06-15', flightPerPerson: null, flightStatus: 'estimated', notes: '' }],
  });
  await page.evaluate(data => localStorage.setItem('atlas:data:v1', JSON.stringify(data)), { ...emptyData(), trips: [trip] });
  await page.reload();
  await expect(page.locator('.cover-volume')).toHaveText(/^Vol\. \d+$/);
  await page.getByRole('link', { name: 'Open it: ' + trip.name }).click();
  await expect(page).toHaveURL(/\/plan$/);
  await expect(page.locator('.board-brand').getByText('Adventure planner', { exact: true })).toBeVisible();
  await expect(page.locator('.board-heading').getByRole('link', { name: 'Settings' })).toBeVisible();
  await expect(page.locator('.header-share')).toHaveCount(0);
  await expect(page.locator('.board-heading').getByRole('link', { name: 'All Ventures' })).toBeVisible();
  await expect(page.locator('.board-cover').getByRole('button', { name: 'Actions for ' + trip.name })).toBeVisible();
  await expect(page.getByText(/Shape it|Explore|When & how long|Lodging style|Print one-sheet/)).toHaveCount(0);
}

for (const width of [320, 390, 1280]) {
  test('BOARD-01 / 05 / 06: build a dinner itinerary without opening a vote at ' + width + 'px', async ({ page }, info) => {
    await openDinner(page, width);
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    const answer = page.getByLabel('Your answer');
    const add = button('Add to the Venture');
    const lock = button('Lock it in');
    const cover = page.locator('.board-cover');
    const initialWidth = await cover.evaluate(el => el.getBoundingClientRect().width);
    await add.click();
    const menu = page.getByRole('group', { name: 'Add a category' });
    await expect(menu.getByRole('button')).toHaveText(['Activity', 'Food', 'Flights', 'Transport', 'Other']);
    await button('Activity').click();
    await expect(page.getByRole('button', { name: /^Edit question · / })).toContainText('What activities should we do?');
    expect(await cover.evaluate(el => el.getBoundingClientRect().width)).toBe(initialWidth);
    await expect(lock).toHaveClass(/btn-primary/);
    await expect(lock).toBeDisabled();
    await expect(button('Save as a question')).toHaveAccessibleDescription('Decide later. Only you see it.');
    await expect(page.locator('article')).toHaveCount(0);
    if (width < 640) {
      await expect.poll(() => page.evaluate(() => {
        const action = document.querySelector('.board-line .btn')!.getBoundingClientRect();
        const nav = document.querySelector('.bottom-nav')!.getBoundingClientRect();
        return action.top > 0 && action.bottom <= nav.top;
      })).toBe(true);
    }
    await page.screenshot({ path: info.outputPath('add-activity.png') });
    await page.getByRole('button', { name: /^Edit question · / }).click();
    await page.getByLabel('Question', { exact: true }).fill('Before dinner?');
    await button('Done').click();
    await answer.fill('Walk in the park');
    await expect(lock).toBeEnabled();
    await expect(button('Save as a question')).toBeVisible();
    await button('Food').click();
    await expect(answer).toHaveValue('');
    await answer.fill('Pizza on the terrace');
    await add.click();
    await expect(page.locator('article')).toHaveCount(0);
    await add.click();
    await button('Activity').click();
    await expect(page.getByRole('button', { name: /^Edit question · / })).toContainText('Before dinner?');
    await expect(answer).toHaveValue('Walk in the park');
    await lock.click();
    await add.click();
    await button('Food').click();
    await expect(answer).toHaveValue('Pizza on the terrace');
    await lock.click();
    const dinner = page.getByRole('article', { name: 'Pizza on the terrace' });
    await expect(page.locator('article')).toHaveCount(2);
    await expect(page.getByRole('button', { name: /Vote for|Add an idea/ })).toHaveCount(0);
    await expect(dinner).toContainText('Time TBD');
    await dinner.getByRole('button', { name: 'Edit details' }).click();
    await dinner.getByLabel('Time', { exact: true }).fill('18:30');
    await dinner.getByLabel('Price', { exact: true }).fill('36');
    await dinner.getByLabel('Booked').check();
    await button('Save details').click();
    await expect(dinner).toContainText('Booked');
    await page.reload();
    await expect(dinner).toContainText(/6:30\s?PM/);
    await expect(dinner).toContainText('Estimate · $36');
    await expect(page.getByRole('article', { name: 'Walk in the park' })).toHaveCount(1);
    await expect(page.getByText('Locked in', { exact: true })).toHaveCount(2);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await button('Actions for Saturday dinner').click();
    await page.getByRole('menuitem', { name: 'Print one-sheet' }).click();
    await expect(page).toHaveURL(/\/print$/);
    const sheet = page.locator('.print-page').getByRole('article');
    await expect(sheet).toContainText('Walk in the park');
    await expect(sheet).toContainText('Pizza on the terrace · Booked');
    await expect(sheet).toContainText('$36');
    await expect(sheet).not.toContainText(/Getting there|Airfare|No plans yet/);
    await page.getByRole('link', { name: /Back to Plan Board/ }).click();
    await page.getByRole('link', { name: 'All Ventures', exact: true }).click();
    await expect(page).toHaveURL(/\/ventures$/);
    await expect(page.getByRole('heading', { name: 'Your Ventures', exact: true })).toBeVisible();
    await page.getByRole('link', { name: 'Home', exact: true }).click();
    await page.getByRole('link', { name: 'Planner', exact: true }).click();
    await expect(dinner).toBeVisible();
  });
}

test('BOARD-04 / 05: keep multiple votes, change one lock and remind the Planner about a booking', async ({ page }) => {
  await openDinner(page, 390);
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await button('Something to eat').click();
  await button('Eat out').click();
  await page.getByLabel('Your answer').fill('Pasta');
  await button('Save as a question').click();
  await expect(page.getByRole('heading', { name: 'Where should we eat?' })).toBeVisible();
  await expect(button('Vote for Pasta')).toHaveAttribute('aria-pressed', 'false');
  await button('Add an idea').click();
  await page.getByLabel('Your idea').fill('Pizza');
  await button('Add idea').click();
  for (const name of ['Pasta', 'Pizza']) await button('Vote for ' + name).click();
  await expect(page.getByText('Open question')).toBeVisible();
  const options = page.locator('.board-option');
  await options.first().getByRole('button', { name: 'Lock this option' }).click();
  await options.first().getByRole('button', { name: 'Edit details' }).click();
  await page.getByLabel('Booked').check();
  await button('Save details').click();
  await options.last().getByRole('button', { name: 'Lock this option' }).click();
  await expect(page.getByRole('heading', { name: 'Pizza' })).toBeVisible();
  await expect(page.getByText(/Check your reservation for Pasta/)).toBeVisible();
  await expect(options.first()).not.toContainText('Booked');
  await expect(options.last()).toContainText('Booked');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Pizza' })).toBeVisible();
  for (const name of ['Pasta', 'Pizza']) await expect(button('Vote for ' + name)).toHaveAttribute('aria-pressed', 'true');
  await button('Vote for Pizza').click();
  await expect(button('Vote for Pizza')).toHaveAttribute('aria-pressed', 'false');
  await expect(options.first().getByRole('button', { name: 'Vote for Pizza' })).toBeVisible();
  await expect(page.getByText('Locked in', { exact: true })).toHaveCount(1);
});

test('BOARD-06: a place can be marked as someone’s home', async ({ page }) => {
  await openDinner(page, 390);
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await button('Something to eat').click();
  await page.getByLabel('Your answer').fill('Taco night');
  await button('Lock it in').click();
  await button('Edit details').click();
  await expect(button('Someone’s home')).toHaveCount(0);
  await page.getByLabel('Where', { exact: true }).fill('12 Sample Street');
  await button('Someone’s home').click();
  await expect(page.getByText('Only people you approve on Who can see it. Keep it out of the name.')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await button('Save details').click();
  await expect(page.getByText('12 Sample Street · Someone’s home')).toBeVisible();
  await page.reload();
  await expect(page.getByText('12 Sample Street · Someone’s home')).toBeVisible();
});

test('D8: reopen old bookmarks and keep earlier answers and independent choices through a duplicate', async ({ page }) => {
  await page.goto('./');
  const trip = createTrip({
    name: 'Last summer', destination: 'The lake', region: '', currency: 'USD', adults: 2,
    children: 0, budgetTotal: null, flexibility: '', dateOptions: [],
  });
  trip.answers = { purpose: 'A quiet afternoon', pace: 'Very slow' };
  trip.candidates = ['Lunch', 'Dinner'].map(name => ({ ...blankCandidate('food'), name, status: 'selected', day: 0 }));
  await page.evaluate(data => localStorage.setItem('atlas:data:v1', JSON.stringify(data)), { ...emptyData(), trips: [trip] });
  for (const bookmark of ['explore', 'itinerary']) {
    await page.goto('./#/trip/' + trip.id + '/' + bookmark);
    await page.reload();
    await expect(page.getByText('A quiet afternoon')).toBeVisible();
    await expect(page.getByText('Locked in', { exact: true })).toHaveCount(2);
    await page.getByRole('button', { name: 'Venture note' }).click();
    await page.getByText('Earlier planning notes', { exact: false }).click();
    await expect(page.getByText(/Very slow/)).toBeVisible();
  }
  await page.getByRole('button', { name: 'Actions for Last summer' }).click();
  await page.getByRole('menuitem', { name: 'Duplicate' }).click();
  await expect(page.getByRole('heading', { name: 'Last summer (copy)' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('article', { name: 'Lunch' })).toBeVisible();
  await expect(page.getByRole('article', { name: 'Dinner' })).toBeVisible();
});

test('Edit Venture keeps the dinner board visible, saves one change at a time and respects old links', async ({ page }) => {
  await openDinner(page, 585);
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const showDetails = page.getByRole('link', { name: 'Edit Venture', exact: true });
  const details = page.getByRole('region', { name: 'Edit Venture' });
  const done = page.getByRole('link', { name: 'Done', exact: true });
  const save = button('Save changes');
  await button('Actions for Saturday dinner').click();
  await page.getByRole('menuitem', { name: 'Edit Venture' }).click();
  await expect(page).toHaveURL(/\/setup$/);
  await page.reload();
  await expect(details).toBeVisible();
  await expect(details).toContainText('Planning for 3 people');
  await expect(details).toContainText('Add a place');
  await expect(details.locator('input, select')).toHaveCount(0);
  await expect(page.getByText(/Venture settings|Destination|Wider region|Date flexibility|Exit Venture/)).toHaveCount(0);
  await expect(button('Add to the Venture')).toBeVisible();
  await button('Rename Venture').click();
  await expect(page.getByLabel('Place (optional)', { exact: true })).toHaveValue('');
  await page.getByLabel('Venture name').fill('Throwaway');
  await button('Cancel').click();
  await expect(details.getByRole('heading', { name: 'Saturday dinner' })).toBeVisible();
  await page.getByRole('button', { name: /^Edit place · / }).click();
  await page.getByLabel('Place (optional)', { exact: true }).fill('Arts District');
  await save.click();
  // A date or time changes only in Change the date (D7), which returns to the board after saving.
  await page.getByRole('button', { name: /^Edit schedule · / }).click();
  await page.getByRole('button', { name: /^Change the date · / }).click();
  await expect(page.getByRole('heading', { name: 'Change the date' })).toBeVisible();
  await page.getByRole('button', { name: 'Add times' }).click();
  await page.getByLabel('Start time').selectOption('18:00');
  await page.getByLabel('End time').selectOption('21:00');
  await button('Save new date').click();
  await expect(page).toHaveURL(/\/plan$/);
  await expect(page.getByRole('heading', { name: 'Let your Crew know' })).toHaveCount(0);
  await showDetails.click();
  await page.getByRole('button', { name: /^Edit planning headcount · / }).click();
  await expect(page.getByText(/Adults|Children/)).toHaveCount(0);
  await page.getByLabel('Planning headcount').fill('4');
  await save.click();
  await done.click();
  await expect(page).toHaveURL(/\/plan$/);
  await page.reload();
  await showDetails.click();
  await expect(details).toContainText('Arts District');
  await expect(details).toContainText('Planning for 4 people');
  await done.click();
  await button('Add to the Venture').click();
  await button('Other').click();
  await expect(page.getByRole('button', { name: /^Edit question · / })).toContainText('What other adventures shall we have?');
  await page.getByLabel('Your answer').fill('Try a new dessert');
  await showDetails.click();
  await done.click();
  await expect(page.getByLabel('Your answer')).toHaveValue('Try a new dessert');
  await button('Lock it in').click();
  await expect(page.getByRole('heading', { name: 'Try a new dessert' })).toBeVisible();
});

test('A new travel question accepts ideas while older leg records stay private', async ({ page }) => {
  await openDinner(page, 390);
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await button('Add to the Venture').click();
  await button('Flights').click();
  await expect(page.getByRole('button', { name: /^Edit question · / })).toContainText('Which flights should we take?');
  await button('Transport').click();
  await expect(page.getByRole('button', { name: /^Edit question · / })).toContainText('How should we get around?');
  await button('Save as a question').click();
  await button('Add an idea').click();
  await page.getByLabel('Your idea').fill('Take the train');
  await button('Add idea').click();
  await button('Vote for Take the train').click();
  await page.reload();
  await expect(button('Vote for Take the train')).toHaveAttribute('aria-pressed', 'true');
});

test('Food is optional and open-ended. A potluck can keep several dishes without a vote.', async ({ page }) => {
  await openDinner(page, 390);
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const answer = page.getByLabel('Your answer');
  await button('Add to the Venture').click();
  await button('Food').focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: /^Edit question · / })).toContainText('What’s the plan for food?');
  await expect(page.locator('.food-choices [aria-pressed=true]')).toHaveCount(0);
  await expect(page.getByText(/restaurant|reservation|Find a table/i)).toHaveCount(0);
  await answer.fill('Fruit salad');
  for (const [preset, question] of [
    ['Order in', 'What should we order?'], ['Cook together', 'What should we make?'],
    ['Eat out', 'Where should we eat?'], ['Potluck', 'Who’s bringing what?'],
  ]) {
    await button(preset).focus();
    await page.keyboard.press('Space');
    await expect(page.getByRole('button', { name: /^Edit question · / })).toContainText(question);
    await expect(button(preset)).toHaveAttribute('aria-pressed', 'true');
    await expect(answer).toHaveValue('Fruit salad');
    await expect(page.getByRole('article')).toHaveCount(0);
  }
  await page.getByRole('button', { name: /^Edit question · / }).click();
  await page.getByLabel('Question', { exact: true }).fill('Who can bring a side?');
  await button('Done').click();
  await button('Eat out').click();
  await button('Potluck').click();
  await expect(page.getByRole('button', { name: /^Edit question · / })).toContainText('Who can bring a side?');
  await button('Lock it in').click();
  await button('Add another dish').click();
  await expect(button('Potluck')).toHaveAttribute('aria-pressed', 'true');
  await expect(answer).toHaveValue('');
  await answer.fill('Chocolate cake');
  await button('Lock it in').click();
  await page.reload();
  await expect(page.getByText('Food · Potluck')).toHaveCount(2);
  await expect(page.getByText('Locked in', { exact: true })).toHaveCount(2);
  await expect(page.getByRole('button', { name: /Vote for/ })).toHaveCount(0);
  await button('Actions for Saturday dinner').click();
  await page.getByRole('menuitem', { name: 'Print one-sheet' }).click();
  const sheet = page.locator('.print-page');
  await expect(sheet).toContainText('Fruit salad');
  await expect(sheet).toContainText('Chocolate cake');
  await expect(sheet).not.toContainText(/airport|hotel|flights|reservation/i);
});

test('Brief makes access and food preferences visible without a travel questionnaire', async ({ page }) => {
  await openDinner(page, 320);
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await button('Add a note').click();
  await page.getByLabel('What should it feel like?').fill('A quiet evening');
  await page.getByLabel('Anything to avoid?').fill('No seafood');
  await page.getByLabel('Notes for the Crew').fill('Step-free entrance on the north side');
  await button('Close note').click();
  await page.reload();
  await expect(page.getByText('A quiet evening')).toBeVisible();
  await expect(page.getByText(/No seafood/)).toBeVisible();
  await expect(page.getByText('Step-free entrance on the north side')).toBeVisible();
  await button('Something to do').click();
  await page.getByLabel('Your answer').fill('A walk in the park');
  await button('Lock it in').click();
  await button('Edit details').click();
  await expect(page.getByText(/The town where you stay|Lodge|hotel/)).toHaveCount(0);
  await expect(page.getByLabel('Where', { exact: true })).toBeVisible();
  await button('Cancel').click();
  await button('Actions for Saturday dinner').click();
  await page.getByRole('menuitem', { name: 'Print one-sheet' }).click();
  await expect(page.locator('.print-page')).toContainText('A quiet evening');
  await expect(page.locator('.print-page')).not.toContainText(/No seafood|Step-free entrance/);
});

test('BOARD-09: Whole Venture gear is separate from votes and preserves private packing across reloads', async ({ page }) => {
  await openDinner(page, 390);
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const getGear = page.getByRole('region', { name: 'What to bring' });
  const allGear = page.getByRole('button', { name: /^What to bring/ });
  const chair = getGear.getByRole('listitem', { name: 'Folding chairs' });
  await button('Add to the Venture').click();
  await button('What to bring').click();
  await button('Add an item').click();
  await page.getByLabel('Item', { exact: true }).fill('Folding chairs');
  await page.getByLabel('How many?').fill('2');
  await button('Add item').click();
  await expect(chair).toContainText('0 of 2 claimed');
  await button('I’ll bring one').click();
  await expect(chair).toContainText('1 needed');
  await button('Bring one more').focus();
  await page.keyboard.press('Enter');
  await expect(chair).toContainText('Covered');
  await expect(button('Release one')).toBeFocused();
  await button('Release one').click();
  await button('Add an item').click();
  await button('Bring your own').click();
  await page.getByLabel('Item', { exact: true }).fill('Water bottle');
  await button('Add item').click();
  await expect(page.getByRole('article')).toHaveCount(0);
  await button('My list · 2').click();
  await page.getByLabel('Packed Water bottle').check();
  await page.reload();
  await allGear.click();
  await button('My list · 2').click();
  await expect(page.getByLabel('Packed Water bottle')).toBeChecked();
  await expect(page.getByLabel('Packed Folding chairs')).not.toBeChecked();
  await button('All gear').click();
  await expect(chair).toContainText('1 of 2 claimed');
  await expect(page.getByRole('button', { name: /Vote for/ })).toHaveCount(0);
  await button('Actions for Saturday dinner').click();
  await page.getByRole('menuitem', { name: 'Print one-sheet' }).click();
  await expect(page.locator('.print-page')).toContainText('Folding chairs · 1 of 2 claimed');
  await expect(page.locator('.print-page')).toContainText('Water bottle · 1 per person');
  await expect(page.locator('.print-page')).not.toContainText('Packed');
});

test('BOARD-09: A dish sign-up uses the same gear list and keeps an unfinished food answer', async ({ page }) => {
  await openDinner(page, 390);
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await button('Something to eat').click();
  await button('Potluck').click();
  await page.getByLabel('Your answer').fill('Bean salad');
  await button('What to bring').click();
  await button('Add an item').click();
  await page.getByLabel('Item', { exact: true }).fill('Side dish');
  await button('Add item').click();
  await button('I’ll bring this').click();
  await expect(page.getByLabel('Your answer')).toHaveValue('Bean salad');
  await expect(page.getByRole('article')).toHaveCount(0);
  await button('Lock it in').click();
  await page.reload();
  await expect(page.getByRole('article', { name: 'Bean salad' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'What to bring' })).toHaveCount(1);
  await expect(page.getByText('Shared gear covered')).toBeVisible();
});

test('LAUNCH-06: a shareable Venture keeps Share off the board and on Budget', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('./');
  const trip = createTrip({
    name: 'Cabin Weekend', destination: '', region: '', timeZone: 'UTC',
    currency: 'USD', budgetTotal: null, adults: 3, children: 0, flexibility: '', dateOptions: [],
  });
  trip.groupToken = 'sample';
  trip.maxCrewOptIns = 6;
  await page.evaluate(data => localStorage.setItem('atlas:data:v1', JSON.stringify(data)), { ...emptyData(), trips: [trip] });
  const share = page.getByRole('button', { name: 'Share with your Crew' });
  const gear = page.getByRole('link', { name: 'Settings' }).locator('svg');
  for (const path of ['./', './ventures', './settings', './ventures/' + trip.id + '/budget', './ventures/' + trip.id + '/plan']) {
    await page.goto(path);
    await expect(gear).toHaveCSS('width', '16px');
    await expect(gear).toHaveCSS('height', '16px');
    await expect(page.getByRole('link', { name: 'Settings' })).toHaveCSS('width', '44px');
    await expect(page.getByRole('link', { name: 'Settings' })).toHaveCSS('height', '44px');
    if (path.endsWith('/budget')) await expect(share).toBeVisible();
  }
  await expect(page.locator('.board-cover').getByRole('button', { name: /Invite your Crew/i })).toBeVisible();
  await expect(share).toHaveCount(0);
});
