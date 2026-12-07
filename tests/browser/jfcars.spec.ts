import { expect, test, type Page } from '@playwright/test';

const fixturePassword = 'browser-tests-only-2026';
const newEmail = 'new-buyer@example.test';

async function signIn(page: Page, email: string) {
  const auth = page.getByRole('dialog');
  if (!(await auth.isVisible()))
    await page
      .getByRole('button', { name: 'Sign in', exact: true })
      .first()
      .click();
  await auth.getByLabel('Email address').fill(email);
  await auth.getByLabel('Password', { exact: true }).fill(fixturePassword);
  const reply = page.waitForResponse(
    (res) =>
      res.url().endsWith('/api/auth') && res.request().method() === 'POST',
  );
  await auth
    .locator('form')
    .getByRole('button', { name: 'Sign in', exact: true })
    .click();
  return reply;
}

test('browses and filters the inventory', async ({ page }) => {
  await page.route('**/analytics/collect', (route) =>
    route.fulfill({ status: 204 }),
  );
  const analytics = page.waitForRequest((request) =>
    request.url().endsWith('/analytics/collect'),
  );
  await page.goto('/?utm_campaign=fixture#private-fragment');
  expect((await analytics).postDataJSON()).toEqual({
    type: 'event',
    payload: {
      website: '8cb9318a-e526-4eb0-9f23-f3a28f9eee50',
      hostname: '127.0.0.1',
      url: '/',
    },
  });
  await expect(
    page.getByRole('heading', { name: 'Toyota Fixture Hilux' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Volvo Fixture XC40' }),
  ).toBeVisible();
  await page
    .getByRole('textbox', { name: 'Search make, model or keyword' })
    .fill('Fixture Hilux');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Toyota Fixture Hilux' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Volvo Fixture XC40' }),
  ).toHaveCount(0);
});

test('opens a car and hands its shareable link to WhatsApp', async ({
  page,
  context,
}) => {
  await context.route('https://wa.me/**', (route) =>
    route.fulfill({ body: 'WhatsApp destination captured by test' }),
  );
  await page.goto('/');
  await page
    .getByRole('button', { name: 'View details: Toyota Fixture Hilux' })
    .click();
  const details = page.getByRole('dialog');
  await expect(
    details.getByRole('heading', { name: 'Toyota Fixture Hilux' }),
  ).toBeVisible();
  const link = details.getByRole('link', { name: /WhatsApp/i });
  const url = new URL((await link.getAttribute('href')) ?? '');
  expect(url.hostname).toBe('wa.me');
  expect(url.searchParams.get('text')).toContain('/cars/9001');
  const [popup] = await Promise.all([page.waitForEvent('popup'), link.click()]);
  await expect(
    popup.getByText('WhatsApp destination captured by test'),
  ).toBeVisible();
});

test('signs up with a contact number, verifies email, and signs in', async ({
  page,
  request,
  baseURL,
}) => {
  await page.goto('/');
  await page
    .getByRole('button', { name: 'Sign in', exact: true })
    .first()
    .click();
  const auth = page.getByRole('dialog');
  await auth
    .getByRole('button', { name: 'Create account', exact: true })
    .first()
    .click();
  await auth.getByLabel('Full name').fill('Browser Test Buyer');
  await auth.getByLabel('Email address').fill(newEmail);
  await auth.getByLabel('Phone or WhatsApp (optional)').fill('+1 202 555 0124');
  await auth.getByLabel('Password', { exact: true }).fill(fixturePassword);
  await auth
    .locator('form')
    .getByRole('button', { name: 'Create account', exact: true })
    .click();
  await expect(
    auth.getByText('Check your inbox', { exact: false }),
  ).toBeVisible();
  const mailbox = new URL(baseURL ?? '');
  mailbox.port = String(Number(mailbox.port) + 1);
  mailbox.searchParams.set('email', newEmail);
  const sent = await request.get(mailbox.href);
  expect(sent.ok()).toBeTruthy();
  const { url } = (await sent.json()) as { url: string };
  await page.goto(url);
  await expect(
    auth.getByText('Your email is verified. You can now sign in.'),
  ).toBeVisible();
  expect((await signIn(page, newEmail)).ok()).toBeTruthy();
  await expect(
    page.getByRole('button', { name: /Browser Test Buyer/ }),
  ).toBeVisible();
  const account = await page.request.get('/api/account');
  expect((await account.json()).user.phone).toBe('+1 202 555 0124');
});

test('submits an eBuy request and sees it in the account', async ({ page }) => {
  await page.goto('/');
  expect((await signIn(page, 'buyer@example.test')).ok()).toBeTruthy();
  await expect(page.getByRole('button', { name: /Test buyer/ })).toBeVisible();
  await page.goto('/?view=ebuy');
  const form = page.locator('form.operations-form');
  await form.locator('[name=productName]').fill('Fixture bicycle helmet');
  await form
    .locator('[name=productUrl]')
    .fill('https://shop.example.test/helmet');
  await form.locator('[name=description]').fill('Green helmet in size medium');
  await form.locator('[name=amount]').fill('35');
  await form.locator('[name=destination]').fill('Douala, Cameroon');
  await form.getByRole('button').click();
  await expect(
    page.getByRole('heading', { name: 'Fixture bicycle helmet' }),
  ).toBeVisible();
});

test('staff publishes a checked listing, reserves it, and records the actual sale', async ({
  page,
  request,
}) => {
  await page.goto('/');
  expect((await signIn(page, 'staff@example.test')).ok()).toBeTruthy();
  await page.getByRole('button', { name: 'Admin', exact: true }).click();
  await page
    .getByRole('button', { name: 'Seller listings', exact: true })
    .click();
  const listing = page
    .getByRole('dialog', { name: 'JFcars admin console' })
    .locator('article')
    .filter({ hasText: 'Honda Fixture Jazz' });
  await listing
    .getByLabel('I checked the listing details and chassis number')
    .check();
  await listing.getByRole('button', { name: 'Publish' }).click();
  await expect(
    listing.getByText('Listing verified', { exact: true }),
  ).toBeVisible();
  await listing.getByRole('button', { name: 'Mark reserved' }).click();
  await expect(listing.getByText('Reserved', { exact: true })).toBeVisible();
  const publicCar = await request.get('/cars/9003');
  expect(await publicCar.text()).toMatch(/Verified[\s\S]*Reserved/);
  await listing.getByLabel('Final sale price (XAF)').fill('7599000');
  await listing.getByRole('button', { name: 'Mark sold' }).click();
  await expect(listing.getByText('Sold', { exact: true })).toBeVisible();
  await expect(listing.getByText(/Final sale price.*7,599,000/)).toBeVisible();
  expect((await request.get('/cars/9003')).status()).toBe(404);
});
