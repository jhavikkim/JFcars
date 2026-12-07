# JFcars

JFcars is a Justandfun project and a multilingual vehicle marketplace for
Central African markets. It supports buying, local rentals, parts requests,
shipment updates, account management, and an authenticated admin workspace.

## Docker deployment

Docker Compose builds the application once and runs the compiled worker. It
applies every D1 migration before startup and persists the local D1/R2 state in
named volumes. Copy `.env.example` to `.env`, then start the service:

```bash
cp .env.example .env
docker compose up --build
```

Before accepting registrations, configure transactional email in `.env`:

```dotenv
JFCARS_PUBLIC_URL=https://jfcars.4rbl.com
RESEND_API_KEY=re_your_server_key
JFCARS_FROM_EMAIL=JFcars <noreply@justandfun.com>
JFCARS_REPLY_TO_EMAIL=contact@justandfun.com
JFCARS_CONTACT_EMAIL=contact@justandfun.com
JFCARS_SALES_EMAIL=sales@justandfun.com
JFCARS_ADMIN_EMAIL=jfcars@justandfun.com
JFCARS_INFO_EMAIL=infos@justandfun.com
```

Google Workspace/Gmail hosts the Justandfun inboxes. The web application uses
Resend's HTTPS API for verification and other automated messages because the
Cloudflare worker runtime does not open an SMTP connection. Verify
`justandfun.com` in Resend and publish its SPF, DKIM and DMARC records in DNS.
Replies to automated messages go to `contact@justandfun.com`.

Mailbox responsibilities are:

- `jfcars@justandfun.com`: general JFcars and administrative correspondence.
- `contact@justandfun.com`: customer support, contact form follow-up and replies.
- `sales@justandfun.com`: vehicle, rental, parts and quotation requests, including eBuy quote approvals and declines.
- `noreply@justandfun.com`: automated verification and status messages only.
- `infos@justandfun.com`: optional informational alias, preferably forwarded to
  the contact mailbox rather than advertised as another support channel.

Never commit `.env`; Docker Compose supplies these values to the worker at
runtime. Registration fails closed if delivery is unavailable, and the
incomplete account is removed so the visitor can retry.

Open <http://127.0.0.1:3010>. The port is loopback-only so public traffic must
arrive through Nginx or another reverse proxy. Stop the stack with
`docker compose down`. Add `-v` only when you intentionally want to erase the
local database, uploaded media, and other Miniflare state.

For the self-hosted stack, the reverse proxy must replace `X-Real-IP` with a
trusted client address. JFcars uses this header for the Docker rate limits.
Follow the [Nginx setup](docs/nginx.md) before exposing the service.

For server updates, pull the new revision and rebuild without deleting the
named volume:

```bash
git pull --ff-only origin main
docker compose up -d --build
```

The production container serves prebuilt assets and does not run Vite HMR or
compile pages on demand. Bundled images are served directly instead of through
the framework image-optimizer endpoint.

JFcars owns its email/password authentication and server-side sessions. New
accounts receive the `user` role (customer-facing access). The other role is
`admin`. To bootstrap administrators without
manually editing D1, list their exact addresses in the server `.env`:

```dotenv
JFCARS_ADMIN_EMAILS=admin@justandfun.com
```

Rebuild the container, verify the account's email address, then sign out and
sign in again. A verified allowlisted account is promoted during sign-in. More
than one address can be supplied as a comma-separated list.
Existing administrators can manage other accounts under **Admin → User
accounts**. To revoke an allowlisted administrator, remove the address from
the server list, recreate the web container, and have another administrator
change the account role. Use **Admin → Archive** to restore archived parts
requests and seller inquiries.

The equivalent one-time database command remains available when needed:

```bash
docker compose exec web npm exec -- wrangler d1 execute site-creator-d1 \
  --local --persist-to /app/.wrangler/state --config wrangler.local.jsonc \
  --command "UPDATE auth_users SET role='admin' WHERE email='owner@example.com';"
```

Replace `owner@example.com` with the normalized owner email. There is no public
administrator switch or development administrator shortcut.

## Production checks and recovery

Standard vehicle listings are free during launch. Verified private accounts
may have two live or pending listings. Staff can approve a dealer account in
**Admin → User accounts**, and review the chassis number and actual photos
in **Admin → Seller listings** before publishing.

New listings run for 60 days from publication. Existing live seller listings
receive 60 days from the launch update. Sellers can renew in the final seven
days or after expiry. From **My account → My listings**, sellers can reserve
a car, make it available again, or mark it sold and enter the actual XAF price.
Reserved cars are still visible and checkout is paused. Staff can check the
listing details and chassis number before publishing with a Verified badge.
Separate shop inventory entered directly by staff has its own availability settings.

The seller listings admin tab shows views, WhatsApp clicks, and submitted
enquiries separately. Monthly results show the share of new listings that
received an enquiry within 14 days. Archived enquiries and enquiries from
the listing owner do not count toward that share. New views count once per
listing per visitor per UTC day. Earlier aggregate view totals are retained.

Set the international business number in **Admin → Site content** or
`JFCARS_WHATSAPP_NUMBER`. Public listings exclude samples by default. Add
verified inventory in Admin before launching the storefront.

Monitor `/api/health` for HTTP 200. This endpoint verifies the application can
open its database and read the current schema. Monitor `/api/exchange-rates`
separately for fresh reference rates. The app retains the last successful
snapshot during a provider outage and labels fallback prices as estimates.

Follow the [production operations runbook](docs/production-operations.md) for
nightly encrypted offsite backups, monthly restore drills, and external alerts.
The live-rate monitor uses `/api/exchange-rates?requireLive=1`.

Run the backup command from the server checkout during a maintenance window.
It briefly pauses the service and saves the Docker volume's D1 and R2 state:

```bash
bash scripts/backup-jfcars.sh /var/backups/jfcars/jfcars-2026-12-07.tar.gz
```

Create the backup directory first with restricted permissions. Store a copy
off-host and back up the server configuration and secrets separately. To test
a restore, use a clean checkout and a new, unused Compose project name.
Build the web image, restore a trusted archive into its new volume, and start
on an unused loopback port:

```bash
docker compose -p jfcars-restore build web
docker compose -p jfcars-restore run --rm -T --no-deps --entrypoint tar web -C /app/.wrangler -xzf - < /var/backups/jfcars/jfcars-2026-12-07.tar.gz
JFCARS_PORT=3011 docker compose -p jfcars-restore up -d
curl -fsS http://127.0.0.1:3011/api/health
```

Verify inventory, staff access and uploaded images in the restored instance
before directing traffic there. Backups contain customer records and sessions.

## Development

Run the live development server directly on a development workstation:

```bash
npm install
npm run db:local:migrate
npm run dev
npm run typecheck
npm run lint
npm test
npm run build
```

Install Chromium once with `npx playwright install chromium`, then run
`npm run test:browser`. The suite builds the app, seeds an isolated local
Worker database, and intercepts outgoing verification emails and WhatsApp
navigation.

Vinext is pinned to the tested version in `package.json` and the lockfile.
Review the [Vinext release notes](https://github.com/cloudflare/vinext/releases)
before upgrading. Make upgrades on a separate branch, run the integration
and browser suites, then test the preview before merging into `main`.

Generate a new append-only database migration after changing `db/schema.ts`:

```bash
npm run db:generate
```

Never edit an already-deployed migration. Add a new one instead.

The database diagram, table ownership, constraints, runtime bindings, and
eBuy workflow are documented in
[`docs/database-architecture.md`](docs/database-architecture.md).

## Frontend structure

- `app/page.tsx` is the route-level entry point.
- `components/jfcars/JFCarsApp.tsx` owns cross-feature state, URL state, and
  remote hydration. `components/jfcars/storefront/` contains navigation,
  the hero, inventory filters and results, and the footer.
- `components/jfcars/media.tsx` contains the hero, information pages, and
  shipping gallery.
- `components/jfcars/marketplace-panels.tsx` contains filters, brand UI, parts,
  and seller/contact panels.
- `components/jfcars/account.tsx` contains authentication, cart, checkout, and
  profile experiences.
- `components/jfcars/vehicle.tsx` contains vehicle details, recommendations,
  and comparison.
- `components/jfcars/admin.tsx` coordinates the authenticated admin workspace.
  Its inventory and vehicle forms, storefront content and shipment journal,
  requests, and account records live under `components/jfcars/admin/`.
- `components/jfcars/ebuy/` contains the eBuy request and staff quote views.
- `components/jfcars/config.ts` re-exports storefront data and helpers. The
  server supplies one dictionary from `components/jfcars/locales/`, and the
  storefront imports another language when selected. Sample cars live in
  `lib/sample-cars.ts` and gallery examples in `components/jfcars/gallery-content.ts`.
- `lib/marketplace/types.ts` is the shared client/server contract.

## Persistence

`drizzle/0000_jfcars_marketplace.sql` is the legacy baseline. Migration `0001`
adds normalized vehicle/media, storefront translation/gallery, user-list,
order-item, and seller-request tables with foreign keys and indexes. Migration
`0002` preserves the original vehicle ID in order history even after a listing
is removed.

`lib/marketplace-store.ts` is the canonical repository. On first access after
deployment, it performs an idempotent, DML-only backfill from the old JSON
columns and records four markers in `data_migrations`. Reads then come only from
the normalized tables. Saves write normalized rows and use
`marketplace_revision` for concurrent inventory updates. See the
[legacy table retirement steps](docs/production-operations.md#retire-the-legacy-json-tables)
before removing the old tables from a running database.

The runtime backfill and bulk admin writes use bounded, set-based D1 queries.
The test suite replays every migration and exercises backfill idempotency,
explicitly empty inventory, malformed legacy records, transactional rollbacks,
storefront round-trips, and high-volume order-history reads in Miniflare.

Migration `0008` adds first-party users and hashed server-side sessions.
Migration `0009` adds mandatory email verification for new accounts, with
one-time token digests and a 60-minute expiry. Existing accounts are marked as
verified during migration. Raw passwords, session tokens, and verification
tokens are never stored in the database.
