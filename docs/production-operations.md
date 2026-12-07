# JFcars production operations

The server checkout is `/opt/abe-management/sites/jfcars`. Use the
[Nginx setup](nginx.md) for proxy and response headers.

## Retire the legacy JSON tables

First deploy the mirror-free release and let Compose apply migration `0013`.
It copies the inventory revision to `marketplace_revision`. The two JSON
tables remain readable for installations that still need the initial backfill.

Verify the new release against a restored copy of the production volume.
Check inventory, storefront content, account profiles, saved vehicles, carts,
and staff approval. Take a fresh verified backup before cutting over. Confirm
that all five markers listed in `ops/drop-legacy-mirrors.sql` exist.

During a maintenance window, stop the web service so no older application
process can still access the legacy tables. From the server checkout, run
the retirement script in one Wrangler invocation using the same Compose
volume that the web service uses.

```bash
docker compose stop web
docker compose run --rm -T --no-deps --entrypoint npx web wrangler d1 execute site-creator-d1 \
  --local --persist-to /app/.wrangler/state --config /app/wrangler.local.jsonc \
  --file /app/ops/drop-legacy-mirrors.sql
docker compose start web
```

Check `/api/health` and the same storefront and account flows again. If a
rollback requires a build that still writes legacy JSON, restore the
pre-cutover archive first. A later schema migration can remove the legacy
declarations after the restored-volume check and production retirement.

## First-party traffic analytics

Run Umami in a separate Compose project. Its dashboard and PostgreSQL database
stay off the public internet. Set `UMAMI_DB_PASSWORD` and `UMAMI_APP_SECRET`
in a root-readable `/etc/jfcars/analytics.env`. Generate each value separately
with `openssl rand -hex 32`. Port 3011 must be available on the host.

```bash
docker compose --env-file /etc/jfcars/analytics.env -f ops/analytics/compose.yaml up -d
```

Use a trusted SSH port forward to open the dashboard at
`http://127.0.0.1:3011`. Change its initial password, then add the
`jfcars.4rbl.com` website and copy its website ID.

```bash
ssh -N -L 3011:127.0.0.1:3011 YOUR_VPS_SSH_TARGET
sudo install -m 0644 ops/nginx/analytics.conf /etc/nginx/snippets/jfcars-analytics.conf
```

Include `/etc/nginx/snippets/jfcars-analytics.conf` in the JFcars HTTPS server
block and run `sudo nginx -t && sudo systemctl reload nginx`. If you chose a
different loopback port, update the Nginx proxy target to match.
Set `JFCARS_UMAMI_WEBSITE_ID` in JFcars' main `.env` and rebuild the web service.
Open the public homepage and confirm a page view in the Umami dashboard.

Use monthly visitors from Umami alongside enquiry rates in **Admin → Listing
metrics** when reviewing the free launch offer. The first-party collector
sends public page paths without URL parameters or form content and adds
no analytics cookies. Umami's separate PostgreSQL volume is outside the
JFcars volume archive below. Leaving the website ID blank disables collection.

- [Umami installation](https://docs.umami.is/docs/install)
- [Umami collection API](https://docs.umami.is/docs/api/sending-stats)

## Nightly offsite backup

Configure a private Cloudflare R2 bucket and an rclone S3 remote scoped to
that bucket. Use an age key to encrypt each archive before it leaves the server.
Keep the archive decryption key and the server's configuration backups in a
separate recovery location. The monthly drill also needs a restricted private
key file on the host that runs it.

Install `rclone`, `age`, and `flock` on the server. Create
`/etc/jfcars/backup.env` readable only by root. Use the root rclone config and
set these values for your account.

```dotenv
JFCARS_BACKUP_REMOTE=jfcars-r2:YOUR_PRIVATE_BUCKET/production
JFCARS_BACKUP_AGE_RECIPIENT=age1REPLACE_WITH_PUBLIC_RECIPIENT
JFCARS_BACKUP_AGE_IDENTITY=/etc/jfcars/backup.agekey
# RCLONE_CONFIG=/root/.config/rclone/rclone.conf
```

Check the destination with `rclone lsf`. In a maintenance window, run the
backup and the restore drill once before installing cron. The backup briefly
stops the app to obtain a consistent copy of D1 and uploaded media. It restarts
the app before encrypting, uploading, and verifying the remote bytes. The
drill downloads the latest encrypted backup, checks the database before startup,
then starts an isolated copy to check HTTP health and the uploaded media.

```bash
cd /opt/abe-management/sites/jfcars
sudo bash -c 'set -a; source /etc/jfcars/backup.env && bash scripts/offsite-backup-jfcars.sh'
sudo bash -c 'set -a; source /etc/jfcars/backup.env && bash scripts/restore-drill-jfcars.sh'
sudo install -m 0644 ops/jfcars-backup.cron /etc/cron.d/jfcars
```

Cron runs the backup nightly at 02:17 and the drill on the first day of each
month at 03:43, in the server's local time. The drill uses the existing
`jfcars-web` image, a new Compose project and an unpublished port. It removes
its own temporary container and volume. Verify a successful run from cron.
If the server has a mail transport, cron sends output to
`jfcars@justandfun.com`. Set your retention window on the private backup
bucket after confirming the restore works.

The archive covers the Compose volume's D1 database and uploaded files.
Back up `.env` and Nginx configuration separately with restricted access.
The nightly backup and monthly drill require a working container, an offsite
destination, credentials and the age key to be configured first.

- [Cloudflare R2 with rclone](https://developers.cloudflare.com/r2/examples/rclone/)

## Off-server uptime alerts

Use UptimeRobot's free plan with checks every five minutes. In the JFcars
account, create these monitors and assign the verified email notification channel
to both. Enable alerts for downtime and recovery. The free plan's email channel
is typically the account email. Use the JFcars operations mailbox for that
account if alerts should go there.

| Monitor | HTTPS endpoint | Expected result |
| --- | --- | --- |
| JFcars site and database | `https://jfcars.4rbl.com/api/health` | HTTP 200 |
| JFcars live exchange rates | `https://jfcars.4rbl.com/api/exchange-rates?requireLive=1` | HTTP 200 when a fresh live snapshot is available. HTTP 503 on fallback. |

The normal exchange-rate request still returns usable estimates when the provider
is unavailable. Confirm ingestion and alert delivery in the monitor dashboard
without interrupting the production site.

- [Create an UptimeRobot monitor](https://help.uptimerobot.com/en/articles/11358364-how-to-create-your-first-monitor-on-uptimerobot-quick-setup-guide)
- [Assign an email alert channel](https://help.uptimerobot.com/en/articles/11360953-uptimerobot-personal-notification-channels-setup-guide)
