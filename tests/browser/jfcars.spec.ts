import { expect, test, type Page } from '@playwright/test';

const fixturePassword = 'browser-tests-only-2026';
const newEmail = 'new-buyer@example.test';

test('dismisses the mobile menu from outside, with Escape, and on navigation', async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  try {
    const page = await context.newPage();
    await page.goto('/');
    const toggle = page.getByRole('button', { name: 'Menu', exact: true });
    const menu = page.locator('#jfcars-mobile-menu');

    await toggle.tap();
    await expect(menu).toBeVisible();
    const bounds = await menu.boundingBox();
    expect(bounds).not.toBeNull();
    await page.touchscreen.tap(4, bounds!.y + 32);
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');

    await toggle.tap();
    await menu.getByRole('button', { name: 'Gallery & shipping' }).focus();
    await page.keyboard.press('Escape');
    await expect(toggle).toBeFocused();
    await expect(menu).toHaveCount(0);

    await toggle.tap();
    await menu.getByRole('button', { name: 'Gallery & shipping' }).tap();
    await expect(
      page.getByRole('heading', {
        name: 'Real photos. Clear shipping updates.',
      }),
    ).toBeVisible();
    await expect(menu).toHaveCount(0);
  } finally {
    await context.close();
  }
});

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

test('renders search results and follows listing links with JavaScript disabled', async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    baseURL,
  });
  try {
    const page = await context.newPage();
    await page.goto('/?lang=fr');
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
    await expect(
      page.getByRole('heading', { name: 'Toyota Fixture Hilux' }),
    ).toBeVisible();
    await page
      .getByRole('textbox', { name: 'Marque, modèle ou mot-clé' })
      .fill('Fixture Hilux');
    await page.getByRole('button', { name: 'Rechercher', exact: true }).click();
    await expect(page).toHaveURL(/q=Fixture\+Hilux/);
    await expect(
      page.getByRole('heading', { name: 'Volvo Fixture XC40' }),
    ).toHaveCount(0);
    await page
      .getByRole('link', { name: 'Voir les détails: Toyota Fixture Hilux' })
      .click();
    await expect(
      page.getByRole('heading', { name: '2022 Toyota Fixture Hilux' }),
    ).toBeVisible();
  } finally {
    await context.close();
  }
});

test('advertises only public pages and cars to crawlers', async ({
  request,
  baseURL,
}) => {
  const robots = await request.get('/robots.txt');
  expect(robots.ok()).toBeTruthy();
  expect(await robots.text()).toContain(`Sitemap: ${baseURL}/sitemap.xml`);
  const sitemap = await request.get('/sitemap.xml');
  expect(sitemap.ok()).toBeTruthy();
  const xml = await sitemap.text();
  expect(xml).toContain(`<loc>${baseURL}/policies/privacy</loc>`);
  const carUrl = `${baseURL}/cars/9001`;
  const languages = ['en', 'fr', 'es', 'pt'];
  const alternates = languages.map((language) => [
    language,
    language === 'en' ? carUrl : `${carUrl}?lang=${language}`,
  ]);
  const entries = xml.match(/<url>[\s\S]*?<\/url>/g) ?? [];
  expect(xml).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"');
  for (const [, url] of alternates) {
    const matches = entries.filter((entry) =>
      entry.includes(`<loc>${url}</loc>`),
    );
    expect(matches).toHaveLength(1);
    for (const [language, href] of [...alternates, ['x-default', carUrl]]) {
      expect(matches[0]).toContain(
        `<xhtml:link rel="alternate" hreflang="${language}" href="${href}" />`,
      );
    }
    const page = await request.get(url);
    expect(page.ok()).toBeTruthy();
    const html = await page.text();
    expect(html).toContain(`<link rel="canonical" href="${url}"`);
  }
  expect(xml).not.toContain('/cars/1</loc>');
  expect(xml).not.toContain('reset-password');
  expect(xml).not.toContain('/cars/9003');
});

test('loads a different dictionary when language changes and remembers it on return', async ({
  page,
}) => {
  const scripts: string[] = [];
  page.on('request', (request) => {
    if (request.resourceType() === 'script')
      scripts.push(new URL(request.url()).pathname);
  });
  await page.goto('/?lang=es');
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  expect(
    scripts.some((path) =>
      /\/(en|fr|es|pt|admin|EBuyPanel|vehicle|marketplace-panels)-[^/]+\.js$/.test(
        path,
      ),
    ),
  ).toBeFalsy();
  const locale = page.getByRole('button', { name: /Idioma/ });
  await locale.click();
  await page.getByRole('button', { name: 'Francés' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
  await expect(
    page.getByRole('heading', {
      name: 'Trouvez la voiture qui vous ressemble.',
    }),
  ).toBeVisible();
  expect(scripts.some((path) => /\/fr-[^/]+\.js$/.test(path))).toBeTruthy();
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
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
    .getByRole('link', { name: 'View details: Toyota Fixture Hilux' })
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

test('submits an eBuy request from an accepted platform and sees it in the account', async ({ page }) => {
  await page.goto('/');
  expect((await signIn(page, 'buyer@example.test')).ok()).toBeTruthy();
  await expect(page.getByRole('button', { name: /Test buyer/ })).toBeVisible();
  await page.goto('/?view=ebuy');
  const form = page.locator('form.operations-form');
  await form.getByLabel('Shopping platform').selectOption('amazon-jp');
  await expect(form.getByLabel('Currency')).toHaveValue('JPY');
  await form.locator('[name=productName]').fill('Fixture bicycle helmet');
  await form
    .locator('[name=productUrl]')
    .fill('https://amazon.co.jp.example.test/helmet');
  await form.locator('[name=description]').fill('Green helmet in size medium');
  await form.locator('[name=amount]').fill('35');
  await form.locator('[name=destination]').fill('Douala, Cameroon');
  await form.getByRole('button').click();
  await expect(page.getByRole('alert')).toContainText('Use a product link from the selected platform.');
  const invalid = await page.request.post('/api/ebuy', { data: {
    action: 'submit', platformId: 'amazon-jp', productUrl: 'https://amazon.co.jp.example.test/helmet',
    productName: 'Rejected fixture', description: 'A helmet', destination: 'Douala',
    currency: 'JPY', urgency: 'flexible', amount: 35,
  } });
  expect(invalid.status()).toBe(400);
  expect((await page.request.get('/api/ebuy/platforms?admin=1')).status()).toBe(403);
  await form.getByLabel('Product link').fill('https://www.amazon.co.jp/dp/example');
  await form.getByRole('button').click();
  await expect(page.getByRole('heading', { name: 'Fixture bicycle helmet' })).toBeVisible();
  await expect(page.locator('article.operations-card').filter({ hasText: 'Fixture bicycle helmet' })).toContainText('Amazon Japan');
});

test('staff manages platforms and filters their eBuy queue', async ({ page }) => {
  await page.goto('/');
  expect((await signIn(page, 'staff@example.test')).ok()).toBeTruthy();
  await page.getByRole('button', { name: 'Admin', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'JFcars admin console' });
  await dialog.getByRole('button', { name: 'eBuy', exact: true }).click();
  await dialog.getByText(/Manage sourcing platforms/).click();
  await dialog.getByRole('button', { name: 'Add platform' }).click();
  await dialog.getByLabel('Platform name').fill('Fixture Taiwan Marketplace');
  await dialog.getByLabel('Accepted domain').fill('fixture.example.com');
  const form = dialog.locator('form').filter({ hasText: 'Platform name' });
  await form.getByLabel('Source market').selectOption('Taiwan');
  await form.getByLabel('Default currency').selectOption('TWD');
  await form.getByLabel('Accept new requests').check();
  await form.getByRole('button', { name: 'Save platform' }).click();
  await expect(dialog.getByText('Platform saved.')).toBeVisible();
  const catalogs = async () => (await (await page.request.get('/api/ebuy/platforms')).json()).platforms;
  expect(await catalogs()).toEqual(expect.arrayContaining([expect.objectContaining({ name: 'Fixture Taiwan Marketplace', currency: 'TWD' })]));
  await dialog.getByRole('button', { name: 'Edit Amazon Japan' }).click();
  await form.getByLabel('Accept new requests').uncheck();
  await form.getByRole('button', { name: 'Save platform' }).click();
  await expect(dialog.getByText(/Japan · amazon.co.jp · JPY · Disabled/)).toBeVisible();
  expect(await catalogs()).not.toEqual(expect.arrayContaining([expect.objectContaining({ id: 'amazon-jp' })]));
  await expect(dialog.getByText('Overdue (24h)', { exact: true })).toBeVisible();
  await dialog.getByLabel('Search requests').fill('cyclic fixture title');
  await dialog.getByRole('button', { name: 'Apply filters' }).click();
  await expect(dialog.getByText('No requests match these filters.')).toBeVisible();
  await dialog.getByRole('button', { name: 'Clear filters' }).click();
  await expect(dialog.getByText('No requests match these filters.')).toHaveCount(0);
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
