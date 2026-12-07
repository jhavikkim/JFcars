# JFcars production operations

The server checkout is `/opt/abe-management/sites/jfcars`. Use the
[Nginx setup](nginx.md) for proxy and response headers.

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
