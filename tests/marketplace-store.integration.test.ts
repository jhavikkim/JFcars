import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Miniflare } from 'miniflare';

import {
  acceptSellRequest,
  createOrder,
  createSellRequest,
  ensureNormalizedData,
  MarketplaceRevisionConflictError,
  readAccountState,
  readMarketplaceRevision,
  readOrders,
  readSellRequests,
  readStorefrontContent,
  readStorefrontPresentation,
  readVehicles,
  replaceMarketplace,
  saveAccountState,
} from '../lib/marketplace-store';
import type { Car } from '../lib/marketplace/types';
import {
  ListingUnavailableError,
  recordListingEvent,
  readListingLaunchMetrics,
  updateListingSale,
} from '../lib/listing-store';

const migrations = [
  '0000_jfcars_marketplace.sql',
  '0001_light_magneto.sql',
  '0002_brave_nova.sql',
  '0003_fearless_genesis.sql',
  '0004_marketplace_sync_contacts.sql',
  '0005_natural_the_watchers.sql',
  '0006_minor_wild_child.sql',
  '0007_cloudy_thanos.sql',
  '0008_shallow_bucky.sql',
  '0009_email_verification.sql',
  '0010_certain_green_goblin.sql',
  '0011_lucky_pete_wisdom.sql',
  '0012_listing_lifecycle_and_unique_views.sql',
  '0013_marketplace_revision.sql',
];

async function applyMigrations(db: D1Database, names: string[]) {
  for (const name of names) {
    const sql = readFileSync(
      new URL(`../drizzle/${name}`, import.meta.url),
      'utf8',
    );
    const statements = sql
      .split('--> statement-breakpoint')
      .map((statement) => statement.trim())
      .filter(Boolean)
      .map((statement) => db.prepare(statement));
    if (statements.length) await db.batch(statements);
  }
}

async function emptyDatabase() {
  const mf = new Miniflare({
    modules: true,
    script: 'export default { fetch() { return new Response("ok") } }',
    d1Databases: { DB: `test-${crypto.randomUUID()}` },
  });
  const db = await mf.getD1Database('DB');
  return { db, dispose: () => mf.dispose() };
}

async function database() {
  const instance = await emptyDatabase();
  try {
    await applyMigrations(instance.db, migrations);
  } catch (error) {
    await instance.dispose();
    throw error;
  }
  return instance;
}

void test('retires legacy mirrors only after backfill and keeps the inventory revision', async () => {
  const { db, dispose } = await emptyDatabase();
  try {
    await applyMigrations(db, migrations.slice(0, -1));
    await db
      .prepare(`INSERT INTO marketplace_state (id, revision) VALUES (1, 27)`)
      .run();
    await applyMigrations(db, migrations.slice(-1));
    const retirement = readFileSync(
      new URL('../ops/drop-legacy-mirrors.sql', import.meta.url),
      'utf8',
    );
    const retire = () =>
      db.batch(
        retirement
          .split(';')
          .map((sql) => sql.trim())
          .filter(Boolean)
          .map((sql) => db.prepare(sql)),
      );
    await assert.rejects(retire(), /CHECK constraint/i);
    await ensureNormalizedData(db);
    assert.equal(await readMarketplaceRevision(db), 27);
    await replaceMarketplace(db, [validCar()], {}, 27);
    assert.equal(
      (
        await db
          .prepare('SELECT revision FROM marketplace_state WHERE id = 1')
          .first<{ revision: number }>()
      )?.revision,
      27,
    );
    await saveAccountState(
      db,
      'retirement-test',
      { name: 'Seller' },
      { cart: [], rentalCart: [], saved: [901] },
    );
    assert.equal(
      (
        await db
          .prepare(
            "SELECT COUNT(*) AS count FROM account_state WHERE user_id = 'retirement-test'",
          )
          .first<{ count: number }>()
      )?.count,
      0,
    );
    await retire();
    await ensureNormalizedData(db);
    assert.equal(await readMarketplaceRevision(db), 28);
    assert.equal((await readVehicles(db))[0].id, 901);
    assert.deepEqual(
      (await readAccountState(db, 'retirement-test')).saved,
      [901],
    );
    await assert.rejects(
      db.prepare('SELECT * FROM marketplace_state').all(),
      /no such table/i,
    );
    await assert.rejects(
      db.prepare('SELECT * FROM account_state').all(),
      /no such table/i,
    );
  } finally {
    await dispose();
  }
});

const validCar = (id = 901): Car => ({
  id,
  make: 'Toyota',
  model: 'Hilux',
  year: 2022,
  price: 19_000_000,
  km: 32_000,
  fuel: 'Diesel',
  body: 'Pickup',
  location: 'Douala',
  image: 'https://example.com/hilux-main.webp',
  images: [
    'https://example.com/hilux-main.webp',
    'https://example.com/hilux-side.webp',
  ],
  badge: 'Verified',
  origin: 'local',
  country: 'Cameroon',
  city: 'Douala',
  available: true,
  hidden: false,
  sample: false,
  rentable: true,
  dailyRate: 50_000,
});

void test('backfill preserves an explicitly empty inventory', async () => {
  const { db, dispose } = await database();
  try {
    await db
      .prepare(
        `INSERT INTO marketplace_state (id, inventory, storefront_content)
         VALUES (1, '[]', '{}')`,
      )
      .run();
    await ensureNormalizedData(db);
    assert.equal((await readVehicles(db, true)).length, 0);
    assert.equal(
      (
        await db
          .prepare(
            `SELECT COUNT(*) AS count FROM data_migrations
             WHERE name = 'marketplace_v1'`,
          )
          .first<{ count: number }>()
      )?.count,
      1,
    );
  } finally {
    await dispose();
  }
});

void test('backfill keeps valid legacy cars and skips malformed records', async () => {
  const { db, dispose } = await database();
  try {
    await db
      .prepare(
        `INSERT INTO marketplace_state (id, inventory, storefront_content)
         VALUES (1, ?, '{}')`,
      )
      .bind(JSON.stringify([validCar(), null, {}, { id: 2, year: 1800 }]))
      .run();
    await ensureNormalizedData(db);
    const cars = await readVehicles(db, true);
    assert.equal(cars.length, 1);
    assert.equal(cars[0]?.id, 901);
    assert.deepEqual(cars[0]?.images, [
      'https://example.com/hilux-main.webp',
      'https://example.com/hilux-side.webp',
    ]);
  } finally {
    await dispose();
  }
});

void test('legacy account, order, and seller data backfills idempotently', async () => {
  const { db, dispose } = await database();
  try {
    const car = validCar();
    const sellerCar = validCar(902);
    await db.batch([
      db
        .prepare(
          `INSERT INTO marketplace_state (id, inventory, storefront_content)
           VALUES (1, ?, '{}')`,
        )
        .bind(JSON.stringify([car])),
      db
        .prepare(
          `INSERT INTO account_state
           (user_id, profile, cart, rental_cart, saved)
           VALUES ('user-1', ?, '[901]', '[]', '[901]')`,
        )
        .bind(
          JSON.stringify({
            name: 'Ada Buyer',
            country: 'Cameroon',
            city: 'Douala',
            preferredContact: 'WhatsApp',
            preferredLanguage: 'pt',
            preferredCurrency: 'AOA',
          }),
        ),
      db
        .prepare(
          `INSERT INTO orders (id, user_id, email, items, total)
           VALUES ('legacy-order', 'user-1', 'ada@example.com', ?, 19000000)`,
        )
        .bind(
          JSON.stringify([
            {
              carId: 901,
              vehicle: 'Toyota Hilux',
              kind: 'buy',
              amount: 19_000_000,
            },
          ]),
        ),
      db
        .prepare(
          `INSERT INTO sell_requests (id, user_id, payload, status)
           VALUES ('legacy-sell', 'user-1', ?, 'Pending')`,
        )
        .bind(JSON.stringify(sellerCar)),
    ]);

    await ensureNormalizedData(db);
    await ensureNormalizedData(db);

    const count = async (table: string) =>
      Number(
        (
          await db
            .prepare(`SELECT COUNT(*) AS count FROM ${table}`)
            .first<{ count: number }>()
        )?.count || 0,
      );
    assert.equal(await count('data_migrations'), 5);
    assert.equal(await count('user_profiles'), 1);
    assert.equal(await count('user_vehicle_lists'), 2);
    assert.equal(await count('order_items'), 1);
    assert.equal(await count('sell_request_details'), 1);
    assert.equal(await count('sell_request_media'), 2);

    const account = await readAccountState(db, 'user-1');
    assert.equal(account.profile?.preferred_language, 'pt');
    assert.equal(account.profile?.preferred_currency, 'AOA');

    const orders = await readOrders(db, 'user-1');
    assert.equal(orders[0]?.items[0]?.carId, 901);
    const sellRequests = await readSellRequests(db);
    assert.equal(sellRequests[0]?.car.id, 902);
    assert.equal(sellRequests[0]?.car.images?.length, 2);
  } finally {
    await dispose();
  }
});

void test('normalized storefront content and gallery round-trip', async () => {
  const { db, dispose } = await database();
  try {
    await replaceMarketplace(db, [validCar()], {
      heroVideo: 'https://example.com/hero.mp4',
      heroImage: 'https://example.com/hero.webp',
      whatsappNumber: '+244 912 345 678',
      theme: {
        heroBackground: '#112233',
        brandSearchBackground: '#223344',
        primaryColor: '#334455',
        accentColor: '#445566',
        headerBackground: '#556677',
        buttonColor: '#667788',
        textColor: '#778899',
      },
      en: {
        headline: 'Cars for Central Africa',
        description: 'Clear inventory and shipment updates.',
        galleryTitle: 'Latest shipment',
        galleryDescription: 'Real photos from our team.',
      },
      pt: {
        headline: 'Automóveis para a África Central',
        description: 'Inventário claro e atualizações de envio.',
        galleryTitle: 'Último envio',
        galleryDescription: 'Fotografias reais da nossa equipa.',
      },
      gallery: [
        {
          id: 'load-1',
          image: 'https://example.com/load.webp',
          status: 'ready_to_ship',
          date: '2026-09-21',
          location: 'Antwerp',
          reference: 'JF-LOAD-1',
          captions: {
            en: 'Ready to ship',
            fr: 'Prêt à expédier',
            pt: 'Pronto para envio',
          },
          comments: {
            en: 'Container checked',
            fr: 'Conteneur vérifié',
            pt: 'Contentor verificado',
          },
        },
        {
          id: 'load-video-1',
          image: 'https://example.com/loading.mp4',
          mediaType: 'video',
          status: 'loaded',
          date: '2026-09-22',
          location: 'Antwerp',
          reference: 'JF-LOAD-1',
          captions: {
            en: 'Loading complete',
            fr: 'Chargement terminé',
          },
          comments: {
            en: 'Final container check',
            fr: 'Contrôle final du conteneur',
          },
        },
      ],
    });
    const content = await readStorefrontContent(db);
    const presentation = await readStorefrontPresentation(db);
    assert.equal(content.heroVideo, 'https://example.com/hero.mp4');
    assert.equal(content.heroImage, 'https://example.com/hero.webp');
    assert.equal(content.whatsappNumber, '+244 912 345 678');
    assert.equal(content.theme?.heroBackground, '#112233');
    assert.equal(content.theme?.brandSearchBackground, '#223344');
    assert.equal(content.theme?.buttonColor, '#667788');
    assert.equal(content.en?.headline, 'Cars for Central Africa');
    assert.equal(content.pt?.headline, 'Automóveis para a África Central');
    assert.equal(content.gallery?.[0]?.captions.fr, 'Prêt à expédier');
    assert.equal(content.gallery?.[0]?.captions.pt, 'Pronto para envio');
    assert.equal(content.gallery?.[0]?.mediaType, 'image');
    assert.equal(content.gallery?.[1]?.mediaType, 'video');
    assert.equal(
      content.gallery?.[1]?.image,
      'https://example.com/loading.mp4',
    );
    assert.equal(presentation.theme?.heroBackground, '#112233');
    assert.equal(presentation.en?.headline, 'Cars for Central Africa');
    assert.equal(presentation.gallery, undefined);
    assert.equal((await readVehicles(db, true)).length, 1);
  } finally {
    await dispose();
  }
});

void test('large media collections persist without silently dropping records', async () => {
  const { db, dispose } = await database();
  try {
    const car = validCar();
    car.images = Array.from({ length: 60 }, (_, index) =>
      index === 0 ? car.image : `https://example.com/hilux-${index}.webp`,
    );
    const gallery = Array.from({ length: 500 }, (_, index) => ({
      id: `shipment-${index}`,
      image: `https://example.com/shipment-${index}.webp`,
      status: 'in_transit' as const,
      date: '2026-09-22',
      location: 'Atlantic route',
      reference: `JF-SHIP-${index}`,
      captions: { en: `Shipment ${index}`, fr: `Expédition ${index}` },
      comments: { en: 'Tracking update', fr: 'Mise à jour du suivi' },
    }));

    await replaceMarketplace(db, [car], { gallery });

    const [vehicles, content] = await Promise.all([
      readVehicles(db, true),
      readStorefrontContent(db),
    ]);
    assert.equal(vehicles[0]?.images?.length, 60);
    assert.equal(content.gallery?.length, 500);
    assert.equal(content.gallery?.[499]?.reference, 'JF-SHIP-499');
  } finally {
    await dispose();
  }
});

void test('marketplace snapshot revision rejects stale writes', async () => {
  const { db, dispose } = await database();
  try {
    const first = await replaceMarketplace(db, [validCar()], {}, 0);
    assert.equal(first.revision, 1);
    assert.equal(await readMarketplaceRevision(db), 1);

    await assert.rejects(
      replaceMarketplace(db, [validCar(902)], {}, 0),
      (error) =>
        error instanceof MarketplaceRevisionConflictError &&
        error.currentRevision === 1,
    );
    assert.deepEqual(
      (await readVehicles(db, true)).map((car) => car.id),
      [901],
    );
    assert.equal(await readMarketplaceRevision(db), 1);
  } finally {
    await dispose();
  }
});

void test('marketplace snapshot update rolls back every table together', async () => {
  const { db, dispose } = await database();
  try {
    await db
      .prepare(
        `CREATE TRIGGER reject_storefront_update
         BEFORE INSERT ON storefront_settings
         BEGIN SELECT RAISE(ABORT, 'forced storefront failure'); END`,
      )
      .run();
    await assert.rejects(
      replaceMarketplace(db, [validCar()], { heroVideo: null }, 0),
    );
    assert.equal((await readVehicles(db, true)).length, 0);
    assert.equal(await readMarketplaceRevision(db), 0);
    assert.equal(
      (
        await db
          .prepare(`SELECT COUNT(*) AS count FROM storefront_settings`)
          .first<{ count: number }>()
      )?.count,
      0,
    );
  } finally {
    await dispose();
  }
});

void test('account preferences persist Portuguese and currency safely', async () => {
  const { db, dispose } = await database();
  try {
    await ensureNormalizedData(db);
    await saveAccountState(
      db,
      'user-settings',
      {
        name: 'Ana Cabinda',
        preferredLanguage: 'pt',
        preferredCurrency: 'AOA',
      },
      { cart: [], rentalCart: [], saved: [] },
    );
    let account = await readAccountState(db, 'user-settings');
    assert.equal(account.profile?.preferred_language, 'pt');
    assert.equal(account.profile?.preferred_currency, 'AOA');

    await saveAccountState(
      db,
      'user-settings',
      {
        name: 'Ana Cabinda',
        preferredLanguage: 'de',
        preferredCurrency: 'BTC',
      },
      { cart: [], rentalCart: [], saved: [] },
    );
    account = await readAccountState(db, 'user-settings');
    assert.equal(account.profile?.preferred_language, '');
    assert.equal(account.profile?.preferred_currency, 'XAF');
  } finally {
    await dispose();
  }
});

void test('currency migration preserves existing D1 account lists', async () => {
  const { db, dispose } = await emptyDatabase();
  try {
    await applyMigrations(db, migrations.slice(0, 3));
    await db.batch([
      db.prepare(
        `INSERT INTO vehicles
         (id, make, model, year, price, mileage_km, fuel, body, origin,
          country, city, import_region, rentable)
         VALUES
         (42, 'Toyota', 'Hilux', 2022, 19000000, 32000, 'Diesel',
          'Pickup', 'local', 'Angola', 'Cabinda', NULL, 0)`,
      ),
      db.prepare(
        `INSERT INTO user_profiles (user_id, name, preferred_language)
         VALUES ('existing-user', 'Ana', 'pt')`,
      ),
      db.prepare(
        `INSERT INTO user_vehicle_lists
         (user_id, vehicle_id, list_kind)
         VALUES ('existing-user', 42, 'saved')`,
      ),
    ]);
    await applyMigrations(db, migrations.slice(3));
    const account = await readAccountState(db, 'existing-user');
    assert.equal(account.profile?.preferred_language, 'pt');
    assert.equal(account.profile?.preferred_currency, 'XAF');
    assert.deepEqual(account.saved, [42]);
  } finally {
    await dispose();
  }
});

void test('order parent rolls back when a child write fails', async () => {
  const { db, dispose } = await database();
  try {
    await ensureNormalizedData(db);
    await db
      .prepare(
        `CREATE TRIGGER reject_order_item
         BEFORE INSERT ON order_items
         BEGIN SELECT RAISE(ABORT, 'forced order item failure'); END`,
      )
      .run();
    await assert.rejects(
      createOrder(db, {
        id: 'order-rollback',
        userId: 'user-1',
        email: 'buyer@example.com',
        items: [
          {
            carId: 1,
            vehicle: 'Volvo XC40 Recharge',
            kind: 'buy',
            amount: 25_500_000,
          },
        ],
        total: 25_500_000,
      }),
    );
    assert.equal(
      (
        await db
          .prepare(`SELECT COUNT(*) AS count FROM orders`)
          .first<{ count: number }>()
      )?.count,
      0,
    );
  } finally {
    await dispose();
  }
});

void test('seller-request parent rolls back when normalized details fail', async () => {
  const { db, dispose } = await database();
  try {
    await ensureNormalizedData(db);
    await db
      .prepare(
        `CREATE TRIGGER reject_sell_details
         BEFORE INSERT ON sell_request_details
         BEGIN SELECT RAISE(ABORT, 'forced sell detail failure'); END`,
      )
      .run();
    await assert.rejects(
      createSellRequest(db, 'sell-rollback', 'user-1', validCar(902)),
    );
    assert.equal(
      (
        await db
          .prepare(`SELECT COUNT(*) AS count FROM sell_requests`)
          .first<{ count: number }>()
      )?.count,
      0,
    );
  } finally {
    await dispose();
  }
});

void test('accepting a seller request advances the marketplace revision', async () => {
  const { db, dispose } = await database();
  try {
    await createSellRequest(db, 'sell-accept', 'user-1', validCar(902));
    assert.equal(await readMarketplaceRevision(db), 0);
    const accepted = await acceptSellRequest(db, 'sell-accept');
    assert.equal(accepted?.car.id, 902);
    assert.equal(accepted?.revision, 1);
    assert.equal(await readMarketplaceRevision(db), 1);
    assert.deepEqual(
      (await readVehicles(db, true)).map((car) => car.id),
      [902],
    );
  } finally {
    await dispose();
  }
});

void test('launch listings enforce private reservations and only count visible listing activity', async () => {
  const { db, dispose } = await database();
  const car = (id: number) => ({
    ...validCar(id),
    sellerType: 'Private' as const,
  });
  try {
    await ensureNormalizedData(db);
    const submissions = await Promise.all([
      createSellRequest(db, 'a', 'private-seller', car(902), 'TESTCHASSIS001'),
      createSellRequest(db, 'b', 'private-seller', car(903), 'TESTCHASSIS002'),
      createSellRequest(db, 'c', 'private-seller', car(904), 'TESTCHASSIS003'),
    ]);
    assert.equal(submissions.filter(Boolean).length, 2);
    assert.equal(
      await createSellRequest(
        db,
        'dealer',
        'private-seller',
        { ...car(905), sellerType: 'Dealer' },
        'TESTCHASSIS004',
      ),
      null,
    );
    const requests = await readSellRequests(db, { ownerId: 'private-seller' });
    assert.equal(requests.length, 2);
    assert.deepEqual(
      await readSellRequests(db, { ownerId: 'different-seller' }),
      [],
    );
    const request = requests[0];
    assert.ok(request?.chassisNumber);
    assert.ok((await acceptSellRequest(db, request.id, true))?.car.verified);
    const [published] = await readSellRequests(db, { requestId: request.id });
    assert.ok(published.firstPublishedAt);
    assert.ok(published.expiresAt);
    await Promise.all([
      recordListingEvent(db, request.car.id, 'view', 'visitor-a'),
      recordListingEvent(db, request.car.id, 'view', 'visitor-a'),
      recordListingEvent(db, request.car.id, 'view', 'visitor-b'),
    ]);
    await recordListingEvent(db, request.car.id, 'whatsapp');
    const [withMetrics] = await readSellRequests(db, { requestId: request.id });
    assert.equal(withMetrics.views, 2);
    assert.equal(withMetrics.whatsappClicks, 1);
    await db
      .prepare(
        "UPDATE sell_requests SET expires_at = datetime('now', '-1 minute') WHERE id = ?",
      )
      .bind(request.id)
      .run();
    await recordListingEvent(db, request.car.id, 'view', 'visitor-c');
    assert.equal(
      (await readVehicles(db)).some((item) => item.id === request.car.id),
      false,
    );
    assert.equal(
      (await readVehicles(db, true)).some((item) => item.id === request.car.id),
      true,
    );
    const [expired] = await readSellRequests(db, { requestId: request.id });
    assert.equal(expired.views, 2);
    assert.equal(expired.canRenew, true);
    assert.equal(
      (await readListingLaunchMetrics(db)).totals.active_listings,
      0,
    );
    assert.ok(
      await createSellRequest(
        db,
        'replacement',
        'private-seller',
        car(906),
        'TESTCHASSIS005',
      ),
    );
  } finally {
    await dispose();
  }
});

void test('listing reservations stay visible and final sale prices are private', async () => {
  const { db, dispose } = await database();
  try {
    await ensureNormalizedData(db);
    const car = { ...validCar(), sellerType: 'Private' as const };
    await createSellRequest(db, 'sale', 'seller', car, 'TESTCHASSIS001');
    await acceptSellRequest(db, 'sale', true);
    assert.equal(
      await updateListingSale(db, 'sale', 'other', 'reserve', null),
      false,
    );
    assert.equal(
      await updateListingSale(db, 'sale', 'seller', 'reserve', null),
      true,
    );
    const [reserved] = await readVehicles(db, false, car.id);
    assert.ok(reserved.listingReservedAt);
    const order = {
      id: 'reserved-order',
      userId: 'buyer',
      email: 'buyer@example.test',
      items: [
        {
          carId: car.id,
          vehicle: 'Toyota Hilux',
          kind: 'buy' as const,
          amount: car.price,
        },
      ],
      total: car.price,
    };
    await assert.rejects(createOrder(db, order, true), ListingUnavailableError);
    assert.deepEqual(await readOrders(db), []);
    assert.equal(
      await updateListingSale(db, 'sale', 'seller', 'release', null),
      true,
    );
    assert.equal(
      (await readVehicles(db, false, car.id))[0].listingReservedAt,
      undefined,
    );
    await createOrder(db, order, true);
    assert.equal((await readOrders(db))[0].items.length, 1);
    assert.equal(
      await updateListingSale(db, 'sale', 'seller', 'sold', -10),
      false,
    );
    assert.equal(
      await updateListingSale(db, 'sale', 'seller', 'sold', 18_500_000),
      true,
    );
    assert.equal(
      await updateListingSale(db, 'sale', 'seller', 'sold', 12_000_000),
      false,
    );
    assert.equal(
      (await readSellRequests(db, { ownerId: 'seller' }))[0].finalSalePriceXaf,
      18_500_000,
    );
    assert.deepEqual(await readVehicles(db, false, car.id), []);
    assert.equal(
      'finalSalePriceXaf' in (await readVehicles(db, true, car.id))[0],
      false,
    );
  } finally {
    await dispose();
  }
});

void test('order reads include every item from the latest 500 orders', async () => {
  const { db, dispose } = await database();
  try {
    await db.batch([
      db.prepare(
        `INSERT INTO vehicles
        (id, make, model, year, price, mileage_km, fuel, body, origin,
         country, city, import_region, rentable)
         VALUES
        (1, 'Toyota', 'Hilux', 2022, 19000000, 32000, 'Diesel', 'Pickup',
         'local', 'Cameroon', 'Douala', NULL, 0)`,
      ),
      db.prepare(
        `WITH RECURSIVE order_number(value) AS (
        SELECT 1 UNION ALL SELECT value + 1 FROM order_number WHERE value < 501
         )
         INSERT INTO orders (id, user_id, email, items, total, created_at)
         SELECT printf('order-%03d', value), 'user-1', 'buyer@example.com',
                '[]', 380000000,
                datetime('2026-01-01', printf('+%d seconds', value))
         FROM order_number`,
      ),
      db.prepare(
        `WITH RECURSIVE order_number(value) AS (
        SELECT 1 UNION ALL SELECT value + 1 FROM order_number WHERE value < 501
         ), item_number(value) AS (
        SELECT 0 UNION ALL SELECT value + 1 FROM item_number WHERE value < 19
         )
         INSERT INTO order_items
        (order_id, position, vehicle_id, vehicle_snapshot_id, vehicle_name,
         kind, amount)
         SELECT printf('order-%03d', order_number.value), item_number.value,
                1, 1, 'Toyota Hilux', 'buy', 19000000
         FROM order_number CROSS JOIN item_number`,
      ),
    ]);
    const orders = await readOrders(db);
    assert.equal(orders.length, 500);
    assert.equal(orders[0]?.id, 'order-501');
    assert.equal(orders[0]?.items.length, 20);
    assert.equal(orders.at(-1)?.id, 'order-002');
    assert.ok(orders.every((order) => order.items.length === 20));
  } finally {
    await dispose();
  }
});
