import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';

// Legacy tables remain for a transition release. Runtime reads use the
// normalized tables after an idempotent DML-only backfill.
export const marketplaceState = sqliteTable(
  'marketplace_state',
  {
    id: integer('id').primaryKey(),
    inventory: text('inventory'),
    partRequests: text('part_requests').notNull().default('[]'),
    sellerInquiries: text('seller_inquiries').notNull().default('[]'),
    storefrontContent: text('storefront_content').notNull().default('{}'),
    revision: integer('revision').notNull().default(0),
    updatedAt: text('updated_at')
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [check('marketplace_singleton_check', sql`${table.id} = 1`)],
);

export const accountState = sqliteTable('account_state', {
  userId: text('user_id').primaryKey(),
  profile: text('profile').notNull().default('{}'),
  cart: text('cart').notNull().default('[]'),
  rentalCart: text('rental_cart').notNull().default('[]'),
  saved: text('saved').notNull().default('[]'),
  updatedAt: text('updated_at')
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
});

export const marketplaceRevision = sqliteTable(
  'marketplace_revision',
  {
    id: integer('id').primaryKey(),
    revision: integer('revision').notNull().default(0),
  },
  (table) => [check('marketplace_revision_singleton_check', sql`${table.id} = 1`)],
);

export const authUsers = sqliteTable(
  'auth_users',
  {
    id: text('id').primaryKey(),
    email: text('email').notNull(),
    name: text('name').notNull(),
    passwordHash: text('password_hash').notNull(),
    passwordSalt: text('password_salt').notNull(),
    passwordIterations: integer('password_iterations').notNull(),
    role: text('role').notNull().default('user'),
    dealerVerified: integer('dealer_verified', { mode: 'boolean' })
      .notNull()
      .default(false),
    disabled: integer('disabled', { mode: 'boolean' }).notNull().default(false),
    createdAt: text('created_at')
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text('updated_at')
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
    lastLoginAt: text('last_login_at'),
    emailVerifiedAt: text('email_verified_at'),
  },
  (table) => [
    uniqueIndex('auth_users_email_idx').on(table.email),
    check('auth_users_role_check', sql`${table.role} IN ('user', 'admin')`),
  ],
);

export const emailVerificationTokens = sqliteTable(
  'email_verification_tokens',
  {
    tokenHash: text('token_hash').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => authUsers.id, { onDelete: 'cascade' }),
    expiresAt: integer('expires_at').notNull(),
    createdAt: text('created_at')
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index('email_verification_tokens_user_idx').on(table.userId),
    index('email_verification_tokens_expires_idx').on(table.expiresAt),
  ],
);

export const authSessions = sqliteTable(
  'auth_sessions',
  {
    tokenHash: text('token_hash').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => authUsers.id, { onDelete: 'cascade' }),
    expiresAt: integer('expires_at').notNull(),
    createdAt: text('created_at')
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index('auth_sessions_user_idx').on(table.userId),
    index('auth_sessions_expires_idx').on(table.expiresAt),
  ],
);

export const passwordResetTokens = sqliteTable('password_reset_tokens', {
  userId: text('user_id')
    .primaryKey()
    .references(() => authUsers.id, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull(),
  expiresAt: integer('expires_at').notNull(),
}, (table) => [uniqueIndex('password_reset_token_hash_idx').on(table.tokenHash)]);

export const exchangeRateCache = sqliteTable('exchange_rate_cache', {
  id: integer('id').primaryKey(),
  snapshot: text('snapshot').notNull(),
  fetchedAt: integer('fetched_at').notNull(),
});

export const ebuyPlatforms = sqliteTable('ebuy_platforms', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  market: text('market').notNull(),
  domain: text('domain').notNull(),
  currency: text('currency').notNull(),
  enabled: integer('enabled').notNull().default(1),
});

export const ebuyRequests = sqliteTable('ebuy_requests', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => authUsers.id),
  productName: text('product_name').notNull(),
  productUrl: text('product_url').notNull(),
  description: text('description').notNull(),
  sourceMarket: text('source_market').notNull(),
  platformId: text('platform_id'),
  platformName: text('platform_name'),
  sourceAmount: real('source_amount').notNull(),
  sourceCurrency: text('source_currency').notNull(),
  destination: text('destination').notNull(),
  urgency: text('urgency').notNull(),
  status: text('status').notNull().default('submitted'),
  quoteXaf: integer('quote_xaf'),
  goodsXaf: integer('goods_xaf'),
  shippingXaf: integer('shipping_xaf'),
  quoteDetails: text('quote_details'),
  trackingReference: text('tracking_reference'),
  lastEventId: text('last_event_id').notNull(),
  createdAt: text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text('updated_at').notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  index('ebuy_requests_owner_created_idx').on(table.userId, table.createdAt),
  check('ebuy_requests_status_check', sql`${table.status} IN ('submitted','unavailable','quoted','approved','declined','purchased','shipped','delivered','cancelled')`),
  check('ebuy_quote_breakdown_check', sql`${table.quoteXaf} IS NULL OR (${table.goodsXaf} IS NOT NULL AND ${table.goodsXaf} > 0 AND ${table.shippingXaf} IS NOT NULL AND ${table.shippingXaf} >= 0 AND ${table.quoteXaf} = ${table.goodsXaf} + ${table.shippingXaf})`),
]);

export const ebuyEvents = sqliteTable('ebuy_events', {
  id: text('id').primaryKey(),
  requestId: text('request_id').notNull().references(() => ebuyRequests.id, { onDelete: 'cascade' }),
  status: text('status').notNull(),
  details: text('details'),
  createdAt: text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [index('ebuy_events_request_idx').on(table.requestId, table.createdAt)]);

export const orders = sqliteTable(
  'orders',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').notNull(),
    email: text('email').notNull(),
    items: text('items').notNull(),
    total: integer('total').notNull(),
    status: text('status').notNull().default('New'),
    requestKey: text('request_key'),
    createdAt: text('created_at')
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index('orders_user_id_idx').on(table.userId),
    uniqueIndex('orders_request_key_idx').on(table.userId, table.requestKey),
    index('orders_status_created_idx').on(table.status, table.createdAt),
  ],
);

export const partRequests = sqliteTable(
  'part_requests',
  {
    id: text('id').primaryKey(),
    userId: text('user_id'),
    vehicle: text('vehicle').notNull(),
    part: text('part').notNull(),
    condition: text('condition').notNull(),
    delivery: text('delivery').notNull(),
    details: text('details').notNull().default(''),
    contactName: text('contact_name').notNull().default(''),
    contactEmail: text('contact_email').notNull().default(''),
    contactPhone: text('contact_phone').notNull().default(''),
    status: text('status').notNull().default('Open'),
    archivedAt: text('archived_at'),
    createdAt: text('created_at')
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index('part_requests_user_id_idx').on(table.userId),
    index('part_requests_status_created_idx').on(table.status, table.createdAt),
  ],
);

export const sellerInquiries = sqliteTable(
  'seller_inquiries',
  {
    id: text('id').primaryKey(),
    userId: text('user_id'),
    carId: integer('car_id').notNull(),
    customer: text('customer').notNull(),
    phone: text('phone').notNull(),
    message: text('message').notNull().default(''),
    archivedAt: text('archived_at'),
    createdAt: text('created_at')
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index('seller_inquiries_car_created_idx').on(table.carId, table.createdAt),
  ],
);

export const sellRequests = sqliteTable(
  'sell_requests',
  {
    id: text('id').primaryKey(),
    userId: text('user_id'),
    payload: text('payload').notNull(),
    status: text('status').notNull().default('Pending'),
    chassisNumber: text('chassis_number'),
    firstPublishedAt: text('first_published_at'),
    expiresAt: text('expires_at'),
    reservedAt: text('reserved_at'),
    soldAt: text('sold_at'),
    finalSalePriceXaf: integer('final_sale_price_xaf'),
    createdAt: text('created_at')
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index('sell_requests_owner_status_idx').on(table.userId, table.status),
  ],
);

export const listingDailyMetrics = sqliteTable(
  'listing_daily_metrics',
  {
    vehicleId: integer('vehicle_id').notNull(),
    day: text('day').notNull(),
    views: integer('views').notNull().default(0),
    whatsappClicks: integer('whatsapp_clicks').notNull().default(0),
  },
  (table) => [primaryKey({ columns: [table.vehicleId, table.day] })],
);

export const listingViewReceipts = sqliteTable(
  'listing_view_receipts',
  {
    day: text('day').notNull(),
    vehicleId: integer('vehicle_id').notNull(),
    visitor: text('visitor').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.day, table.vehicleId, table.visitor] }),
  ],
);

export const requestLimits = sqliteTable('request_limits', {
  key: text('key').primaryKey(),
  windowStart: integer('window_start').notNull(),
  count: integer('count').notNull().default(0),
});

export const vehicles = sqliteTable(
  'vehicles',
  {
    id: integer('id').primaryKey(),
    make: text('make').notNull(),
    model: text('model').notNull(),
    year: integer('year').notNull(),
    price: integer('price').notNull(),
    mileageKm: integer('mileage_km').notNull(),
    fuel: text('fuel').notNull(),
    body: text('body').notNull(),
    badge: text('badge').notNull().default(''),
    color: text('color'),
    transmission: text('transmission'),
    drivetrain: text('drivetrain'),
    doors: integer('doors'),
    seats: integer('seats'),
    origin: text('origin').notNull().default('local'),
    country: text('country'),
    city: text('city'),
    importRegion: text('import_region'),
    engineLitres: real('engine_litres'),
    sellerType: text('seller_type'),
    verified: integer('verified', { mode: 'boolean' }).notNull().default(false),
    available: integer('available', { mode: 'boolean' })
      .notNull()
      .default(true),
    hidden: integer('hidden', { mode: 'boolean' }).notNull().default(false),
    sample: integer('sample', { mode: 'boolean' }).notNull().default(false),
    rentable: integer('rentable', { mode: 'boolean' }).notNull().default(false),
    listedDaysAgo: integer('listed_days_ago').notNull().default(0),
    dailyRate: integer('daily_rate'),
    sortPosition: integer('sort_position').notNull().default(0),
    createdAt: text('created_at')
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text('updated_at')
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    check('vehicles_origin_check', sql`${table.origin} IN ('local', 'abroad')`),
    check(
      'vehicles_import_region_check',
      sql`${table.importRegion} IS NULL OR ${table.importRegion} IN ('Europe', 'Asia', 'America')`,
    ),
    check(
      'vehicles_seller_type_check',
      sql`${table.sellerType} IS NULL OR ${table.sellerType} IN ('Dealer', 'Private')`,
    ),
    check(
      'vehicles_location_shape_check',
      sql`(${table.origin} = 'local' AND ${table.country} IS NOT NULL AND ${table.city} IS NOT NULL AND ${table.importRegion} IS NULL)
          OR (${table.origin} = 'abroad' AND ${table.country} IS NULL AND ${table.city} IS NULL AND ${table.importRegion} IS NOT NULL AND ${table.rentable} = 0)`,
    ),
    index('vehicles_visibility_sort_idx').on(
      table.hidden,
      table.available,
      table.sortPosition,
      table.id,
    ),
    index('vehicles_make_model_idx').on(table.make, table.model),
    index('vehicles_location_idx').on(
      table.origin,
      table.country,
      table.city,
      table.importRegion,
    ),
    index('vehicles_price_year_idx').on(table.price, table.year),
  ],
);

export const vehicleMedia = sqliteTable(
  'vehicle_media',
  {
    vehicleId: integer('vehicle_id')
      .notNull()
      .references(() => vehicles.id, { onDelete: 'cascade' }),
    purpose: text('purpose').notNull().default('gallery'),
    position: integer('position').notNull(),
    url: text('url').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.vehicleId, table.purpose, table.position] }),
    uniqueIndex('vehicle_media_url_idx').on(
      table.vehicleId,
      table.purpose,
      table.url,
    ),
    check(
      'vehicle_media_purpose_check',
      sql`${table.purpose} IN ('card', 'gallery')`,
    ),
  ],
);

export const storefrontSettings = sqliteTable('storefront_settings', {
  id: integer('id').primaryKey(),
  heroVideoUrl: text('hero_video_url'),
  heroImageUrl: text('hero_image_url'),
  whatsappNumber: text('whatsapp_number').notNull().default(''),
  heroBackground: text('hero_background').notNull().default('#f8f1e3'),
  brandSearchBackground: text('brand_search_background')
    .notNull()
    .default('#f9f1df'),
  primaryColor: text('primary_color').notNull().default('#183c36'),
  accentColor: text('accent_color').notNull().default('#db5b2a'),
  headerBackground: text('header_background').notNull().default('#fffdf8'),
  buttonColor: text('button_color').notNull().default('#1f6a4d'),
  textColor: text('text_color').notNull().default('#193a34'),
  updatedAt: text('updated_at')
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
});

export const storefrontTranslations = sqliteTable(
  'storefront_translations',
  {
    locale: text('locale').primaryKey(),
    headline: text('headline').notNull().default(''),
    description: text('description').notNull().default(''),
    galleryTitle: text('gallery_title').notNull().default(''),
    galleryDescription: text('gallery_description').notNull().default(''),
    updatedAt: text('updated_at')
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    check(
      'storefront_locale_check',
      sql`${table.locale} IN ('en', 'fr', 'es', 'pt')`,
    ),
  ],
);

export const galleryItems = sqliteTable(
  'gallery_items',
  {
    id: text('id').primaryKey(),
    imageUrl: text('image_url').notNull(),
    mediaType: text('media_type').notNull().default('image'),
    status: text('status').notNull(),
    eventDate: text('event_date').notNull().default(''),
    departureDate: text('departure_date').notNull().default(''),
    etaDate: text('eta_date').notNull().default(''),
    location: text('location').notNull().default(''),
    reference: text('reference').notNull().default(''),
    sortPosition: integer('sort_position').notNull().default(0),
    createdAt: text('created_at')
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text('updated_at')
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    check(
      'gallery_media_type_check',
      sql`${table.mediaType} IN ('image', 'video')`,
    ),
    check(
      'gallery_status_check',
      sql`${table.status} IN ('ready_to_load', 'loaded', 'ready_to_ship', 'shipped_out', 'in_transit', 'arrived_unloaded', 'in_store')`,
    ),
    index('gallery_status_sort_idx').on(table.status, table.sortPosition),
  ],
);

export const galleryItemTranslations = sqliteTable(
  'gallery_item_translations',
  {
    galleryItemId: text('gallery_item_id')
      .notNull()
      .references(() => galleryItems.id, { onDelete: 'cascade' }),
    locale: text('locale').notNull(),
    caption: text('caption').notNull().default(''),
    comment: text('comment').notNull().default(''),
  },
  (table) => [
    primaryKey({ columns: [table.galleryItemId, table.locale] }),
    check(
      'gallery_translation_locale_check',
      sql`${table.locale} IN ('en', 'fr', 'es', 'pt')`,
    ),
  ],
);

export const userProfiles = sqliteTable(
  'user_profiles',
  {
    userId: text('user_id').primaryKey(),
    name: text('name').notNull().default(''),
    phone: text('phone').notNull().default(''),
    country: text('country').notNull().default(''),
    city: text('city').notNull().default(''),
    preferredContact: text('preferred_contact').notNull().default(''),
    preferredLanguage: text('preferred_language').notNull().default(''),
    preferredCurrency: text('preferred_currency').notNull().default('XAF'),
    updatedAt: text('updated_at')
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    check(
      'user_profiles_language_check',
      sql`${table.preferredLanguage} = '' OR ${table.preferredLanguage} IN ('en', 'fr', 'es', 'pt')`,
    ),
    check(
      'user_profiles_currency_check',
      sql`${table.preferredCurrency} IN ('XAF', 'USD', 'EUR', 'AOA')`,
    ),
  ],
);

export const userVehicleLists = sqliteTable(
  'user_vehicle_lists',
  {
    userId: text('user_id')
      .notNull()
      .references(() => userProfiles.userId, { onDelete: 'cascade' }),
    vehicleId: integer('vehicle_id')
      .notNull()
      .references(() => vehicles.id, { onDelete: 'cascade' }),
    listKind: text('list_kind').notNull(),
    position: integer('position').notNull().default(0),
    addedAt: text('added_at')
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.listKind, table.vehicleId] }),
    check(
      'user_vehicle_list_kind_check',
      sql`${table.listKind} IN ('cart', 'rental_cart', 'saved')`,
    ),
    index('user_vehicle_lists_vehicle_idx').on(table.vehicleId),
  ],
);

export const orderItems = sqliteTable(
  'order_items',
  {
    orderId: text('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
    vehicleId: integer('vehicle_id').references(() => vehicles.id, {
      onDelete: 'set null',
    }),
    vehicleSnapshotId: integer('vehicle_snapshot_id').notNull().default(0),
    vehicleName: text('vehicle_name').notNull(),
    kind: text('kind').notNull(),
    amount: integer('amount').notNull(),
    rentalStart: text('rental_start'),
    rentalEnd: text('rental_end'),
    rentalDays: integer('rental_days'),
    pickup: text('pickup'),
  },
  (table) => [
    primaryKey({ columns: [table.orderId, table.position] }),
    check('order_items_kind_check', sql`${table.kind} IN ('buy', 'rent')`),
    index('order_items_vehicle_idx').on(table.vehicleId),
  ],
);

export const sellRequestDetails = sqliteTable('sell_request_details', {
  requestId: text('request_id')
    .primaryKey()
    .references(() => sellRequests.id, { onDelete: 'cascade' }),
  vehicleId: integer('vehicle_id').notNull(),
  make: text('make').notNull(),
  model: text('model').notNull(),
  year: integer('year').notNull(),
  price: integer('price').notNull(),
  mileageKm: integer('mileage_km').notNull(),
  fuel: text('fuel').notNull(),
  body: text('body').notNull(),
  origin: text('origin').notNull(),
  country: text('country'),
  city: text('city'),
  importRegion: text('import_region'),
  engineLitres: real('engine_litres'),
  sellerType: text('seller_type').notNull().default('Private'),
  color: text('color'),
  transmission: text('transmission'),
  drivetrain: text('drivetrain'),
  doors: integer('doors'),
  seats: integer('seats'),
  badge: text('badge').notNull().default('Pending review'),
  verified: integer('verified', { mode: 'boolean' }).notNull().default(false),
  available: integer('available', { mode: 'boolean' }).notNull().default(true),
  hidden: integer('hidden', { mode: 'boolean' }).notNull().default(true),
  sample: integer('sample', { mode: 'boolean' }).notNull().default(false),
  listedDaysAgo: integer('listed_days_ago').notNull().default(0),
}, (table) => [index('sell_request_details_vehicle_idx').on(table.vehicleId)]);

export const sellRequestMedia = sqliteTable(
  'sell_request_media',
  {
    requestId: text('request_id')
      .notNull()
      .references(() => sellRequests.id, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
    url: text('url').notNull(),
  },
  (table) => [primaryKey({ columns: [table.requestId, table.position] })],
);

export const dataMigrations = sqliteTable('data_migrations', {
  name: text('name').primaryKey(),
  completedAt: text('completed_at')
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
});
