# JFcars database architecture

JFcars uses Cloudflare D1 (SQLite) for structured data and Cloudflare R2 for
uploaded images and videos. The Drizzle schema in `db/schema.ts` is the source
of truth; append-only migrations live in `drizzle/`.

## Current relational structure

```mermaid
erDiagram
    VEHICLES ||--o{ VEHICLE_MEDIA : has
    AUTH_USERS ||--o{ AUTH_SESSIONS : owns
    AUTH_USERS ||--o{ EMAIL_VERIFICATION_TOKENS : verifies_with
    AUTH_USERS o|--o| USER_PROFILES : configures
    VEHICLES o|--o{ ORDER_ITEMS : referenced_by
    VEHICLES ||--o{ USER_VEHICLE_LISTS : saved_in
    USER_PROFILES ||--o{ USER_VEHICLE_LISTS : owns
    ORDERS ||--|{ ORDER_ITEMS : contains
    GALLERY_ITEMS ||--o{ GALLERY_ITEM_TRANSLATIONS : localized_as
    SELL_REQUESTS ||--o| SELL_REQUEST_DETAILS : describes
    SELL_REQUESTS ||--o{ SELL_REQUEST_MEDIA : includes

    VEHICLES {
        integer id PK
        text make
        text model
        integer year
        integer price
        integer mileage_km
        text origin
        text country
        text city
        text import_region
        boolean rentable
        boolean available
        boolean hidden
    }
    VEHICLE_MEDIA {
        integer vehicle_id PK, FK
        text purpose PK
        integer position PK
        text url
    }
    AUTH_USERS {
        text id PK
        text email UK
        text name
        text password_hash
        text password_salt
        integer password_iterations
        text role
        boolean disabled
        text last_login_at
        text email_verified_at
    }
    AUTH_SESSIONS {
        text token_hash PK
        text user_id FK
        integer expires_at
        text created_at
    }
    EMAIL_VERIFICATION_TOKENS {
        text token_hash PK
        text user_id FK
        integer expires_at
        text created_at
    }
    USER_PROFILES {
        text user_id PK
        text name
        text phone
        text country
        text city
        text preferred_contact
        text preferred_language
        text preferred_currency
    }
    USER_VEHICLE_LISTS {
        text user_id PK, FK
        text list_kind PK
        integer vehicle_id PK, FK
        integer position
    }
    ORDERS {
        text id PK
        text user_id
        text email
        integer total
        text status
        text created_at
    }
    ORDER_ITEMS {
        text order_id PK, FK
        integer position PK
        integer vehicle_id FK
        integer vehicle_snapshot_id
        text vehicle_name
        text kind
        integer amount
    }
    STOREFRONT_SETTINGS {
        integer id PK
        text hero_video_url
        text hero_image_url
        text whatsapp_number
        text hero_background
        text brand_search_background
        text primary_color
        text accent_color
        text header_background
        text button_color
        text text_color
    }
    STOREFRONT_TRANSLATIONS {
        text locale PK
        text headline
        text description
        text gallery_title
        text gallery_description
    }
    GALLERY_ITEMS {
        text id PK
        text image_url
        text media_type
        text status
        text event_date
        text departure_date
        text eta_date
        text location
        text reference
    }
    GALLERY_ITEM_TRANSLATIONS {
        text gallery_item_id PK, FK
        text locale PK
        text caption
        text comment
    }
    PART_REQUESTS {
        text id PK
        text user_id
        text vehicle
        text part
        text condition
        text delivery
        text status
    }
    SELLER_INQUIRIES {
        text id PK
        text user_id
        integer car_id
        text customer
        text phone
        text message
    }
    SELL_REQUESTS {
        text id PK
        text user_id
        text status
        text created_at
    }
    SELL_REQUEST_DETAILS {
        text request_id PK, FK
        integer vehicle_id
        text make
        text model
        integer price
        text origin
    }
    SELL_REQUEST_MEDIA {
        text request_id PK, FK
        integer position PK
        text url
    }
    REQUEST_LIMITS {
        text key PK
        integer window_start
        integer count
    }
    DATA_MIGRATIONS {
        text name PK
        text completed_at
    }
    MARKETPLACE_STATE {
        integer id PK
        text inventory_legacy_json
        text storefront_legacy_json
        integer revision
        text updated_at
    }
    ACCOUNT_STATE {
        text user_id PK
        text profile_legacy_json
        text cart_legacy_json
        text saved_legacy_json
        text updated_at
    }
```

The diagram shows physical foreign keys except for the logical user/profile
link. `user_id` values in profiles, orders, requests, and inquiries refer to
the JFcars user identifier but are intentionally not database foreign keys, so
historical and guest records remain available.
Vehicle prices, order totals, and item amounts use XAF as their canonical
stored currency; the selected display currency is a presentation preference.

Passwords are derived with PBKDF2-SHA-256 using a unique random salt and
310,000 iterations. The browser receives an HttpOnly, SameSite=Lax cookie;
only its SHA-256 token digest is stored in `auth_sessions`. Sessions expire
after 30 days. A new account must consume a one-time email verification link
within 60 minutes before a session can be created. Only the SHA-256 digest of
that link token is stored. New accounts start with the `user` role. On sign-in,
JFcars promotes verified accounts to `admin` when their email address appears
in the server's comma-separated `JFCARS_ADMIN_EMAILS` list. Set that variable
in the server's `.env` and recreate the Compose web service before signing in.
Administrators can also manage other verified accounts under **Admin → User
accounts**. A phone number entered during signup is stored in `user_profiles`
and is visible to authorized administrators. See the
[README](../README.md#docker-deployment) for setup and revocation steps.

## Supporting and transition tables

| Table               | Purpose                                                     |
| ------------------- | ----------------------------------------------------------- |
| `request_limits`    | Persistent abuse/rate-limit counters.                       |
| `listing_view_receipts` | Daily deduplication digests. Older receipts are pruned while aggregate totals are kept. |
| `data_migrations`   | Idempotent legacy-backfill markers.                         |
| `marketplace_revision` | Singleton revision used to reject stale inventory updates. |
| `marketplace_state`, `account_state` | Legacy backfill sources. Current saves only write normalized tables. |

The normalized tables are authoritative. Legacy JSON tables remain only for
transition and rollback compatibility and should not receive new features.

## Runtime settings

| Setting             | Local/Docker                                      | Production                                       |
| ------------------- | ------------------------------------------------- | ------------------------------------------------ |
| Structured database | Local Miniflare D1                                | Persistent Miniflare D1 volume                   |
| Uploaded media      | Local Miniflare R2                                | Persistent Miniflare R2 volume                   |
| Schema definition   | `db/schema.ts`                                    | Same committed schema                            |
| Migrations          | `drizzle/*.sql` applied before startup            | Same, applied before every container startup     |
| Admin authorization | `auth_users.role = 'admin'`                       | Same; there is no development bypass             |
| Regular accounts    | `auth_users.role = 'user'`                         | Same; the interface may refer to users as customers |
| User identity       | JFcars email/password and `auth_sessions`          | Same, through an HttpOnly secure session cookie  |
| Languages           | `en`, `fr`, `es`, `pt`                            | Same                                             |
| Currencies          | `XAF`, `USD`, `EUR`, `AOA`                        | Same; canonical stored prices remain XAF         |

Media objects are stored in R2 under validated `storefront/` keys. D1 stores
only their URLs and metadata. Current upload ceilings are 20 MiB for images and
95 MiB for MP4/WebM video.

## Important constraints

- Vehicle origin is `local` or `abroad`.
- Local vehicles require country and city and cannot have an import region.
- Abroad vehicles require `Europe`, `Asia`, or `America`, have no local
  country/city, and cannot be rented.
- Gallery media is `image` or `video`.
- Gallery shipment status is one of `ready_to_load`, `loaded`,
  `ready_to_ship`, `shipped_out`, `in_transit`, `arrived_unloaded`, or
  `in_store`.
- Order items retain a vehicle snapshot identifier if a listing is removed.
- Storefront WhatsApp, hero media, translations, and theme colours are stored
  in dedicated settings tables and are managed through Admin.

## eBuy request workflow

Each `ebuy_requests` record tracks one product link, the customer's listed
price and currency, source market, delivery destination and urgency. Staff
receive a notification to check availability and current pricing within 24
hours and can mark the product unavailable or issue a quote. A quote stores
goods and shipping in XAF. The total equals those two amounts and excludes
customs charges, which the customer pays.

Customers acknowledge customs responsibility before approving a quote. Staff
record purchase, shipment, tracking reference and delivery. Each change
appends to `ebuy_events`. Updates check the most recent event so a customer
cannot approve a quote that has since changed.
