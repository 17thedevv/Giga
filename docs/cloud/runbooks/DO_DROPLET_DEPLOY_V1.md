# DigitalOcean Droplet Deployment Runbook — Giga Cloud Demo v1

Status: Prepared release-candidate deployment procedure for **Giga Cloud Demo v1**
([17T-12](https://linear.app/17thedev/issue/17T-12)). Consolidates the IaaS
Docker Compose stack ([local IaaS runbook](IAAS_LOCAL_DOCKER_V0.1.md)) for
public HTTPS deployment on a single Ubuntu 24.04 DigitalOcean Droplet with real
Gemini Chat enabled and Agent Cloud execution remaining disabled.

No live DigitalOcean provisioning or hosted acceptance is claimed by this
document until an authorized operator executes these steps on a funded Droplet
with the approved public IP and trusted TLS configured and records live output.

> **Current release routing, 2026-12-07:** This generic runbook predates the owner-approved limited v1 rollout. For the current cutover, follow the exact scope, migration hashes, maintenance/backup/rollback sequence, and gates in the [consolidated rollout packet](../../evidence/GIGA_V1_DIGITALOCEAN_ROLLOUT.md). Platform-funded Gemini remains unavailable: do not enable a platform key, seed/reset its budget, or make paid provider calls. Do not use this runbook's generic build-and-start command to trigger migrations. The owner packet requires the dedicated migrate service first and API startup with `--no-deps`, on the existing Droplet only, after the approved start time. This note routes the operator to the scoped approval; it does not expand it.

## Pre-Deploy Operator Approval & Authorization Checklist

Use the owner approval path below only after [ADR-011 is validly adopted](../../decisions/ADR-011-owner-approved-academic-demo.md). Before adoption, existing independent PR #49/#55 review, two-human D16 sign-off and independent ADR-009 approval still apply, subject only to a validly activated ADR-010 exception.


- [ ] **Local technical rehearsal:** Link reproducible startup, restart-persistence, backup, disposable restore and database role checks for the exact candidate. Record independent participation if it occurred.
- [ ] **Candidate CI:** Record the exact application revision approved by the owner and the applicable CI evidence.
- [ ] **Owner release approval:** Record the approved revision, dates, storage boundary and residual risk acceptance. The limit is USD 20 inclusive for at most seven days, one Basic Droplet, and no extra paid services.
- [x] **Public HTTPS choice:** Owner approved direct-IP Let's Encrypt TLS if supported, with automated renewal; no domain/DNS purchase is approved.
- [ ] **Gemini credentials & provider controls:** Owner-approved limit is USD 5, 20 provider requests including retries, 1,024 output tokens/request and 20,480 combined. Verify actual project quota/spending controls and privately configure the owner credential before any live call.
- [x] **Operational decisions:** Owner named 17thedev as operator, authorized an SSH source /32 detected at deployment, and approved the Windows off-host backup path. Agent execution remains disabled.
- [ ] **Academic-demo storage:** Verify the separate offline recovery key and complete the storage items in the [operator checklist](DO_FINAL_OPERATOR_CHECKLIST_V1.md). Production still requires managed durable storage under INV-05.

**Preflight approval record:** Record the valid owner-approved start, end and backup retention dates before provisioning. Obtain revised dates if the prior window elapsed or its conditions were unmet. Delete the Droplet and its data at the approved end only after verifying the encrypted off-host backup and restore. Verify account pricing. No domain or other paid add-on is approved. Billing alerts are notifications, not hard spending caps.

## 1. Prerequisites and Host Sizing

- **Compute (recommended initial demo baseline):** 1 Ubuntu 24.04 LTS Droplet
  (2 vCPU / 4 GiB RAM recommended so clean Node 22 / TypeScript / Vite image
  builds and runtime container limits fit cleanly; configured container ceilings
  are 768 MiB API, 512 MiB PostgreSQL, 128 MiB Nginx).
- **Storage & Backups:** Persistent block/volume space for Docker images,
  PostgreSQL `pgdata` volume, and encrypted/restricted backups under
  `/var/backups/giga` (copied off-host before demos; see single-VM caveats in
  [Cloud Demo v1 Architecture](../GIGA_CLOUD_DEMO_V1_ARCHITECTURE.md)).
- **Public URL:** The owner approved using the Droplet's public IPv4 directly if
  trusted Let's Encrypt IP-address TLS is supported. No domain or DNS purchase
  is approved for this demo.
- **Software on the Droplet:**
  - Docker Engine + Docker Compose v2.30+ (`docker compose version`)
  - Node.js 22+ (`node --version`)
  - Certbot 5.4 or later (`certbot --version`) for Let's Encrypt IP issuance
  - `age` encryption utility from the official project
  - `curl`, `git`, `ufw`
- **Operator workstation:** PowerShell 7.4+, OpenSSH client, and the official
  `age`/`age-keygen` utilities. Docker Engine/Compose is required on the
  rehearsal workstation for the local technical checks.
- **Credentials & Approvals:**
  - Approved `GEMINI_API_KEY` or `GEMINI_API_KEYS` JSON array and reviewed
    `CHAT_MODEL_ID` (for example `gemini-3.1-flash-lite`)
  - Recorded approval for the DigitalOcean budget, public origin and applicable
    release gates above.

## 2. Firewall and Host Hardening

Expose ONLY SSH (`22/tcp`), HTTP (`80/tcp` for HTTPS redirect), and HTTPS
(`443/tcp`). Never expose PostgreSQL (`5432`), Hono (`3000`), Nginx internal
health (`8081`), or debug ports publicly.

```bash
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw --force enable
sudo ufw status verbose
```

Compose publishes Nginx directly on `${GIGA_BIND_IP}:80:8080` and
`${GIGA_BIND_IP}:443:8443`. PostgreSQL and the API remain on internal Docker
networks with zero published host ports.

## 3. Trusted IP TLS Issuance, Renewal and Dereferencing

`compose.yaml` bind-mounts `${TLS_CERT_DIR}:/etc/nginx/tls:ro` and Nginx runs
as UID `101`. Let's Encrypt IP-address certificates require the `shortlived`
profile and are valid for about 160 hours. Certbot 5.4+ supports IP issuance
with the standalone plugin; renewal automation is mandatory. See [Let's Encrypt's
Certbot IP certificate instructions](https://letsencrypt.org/2026/03/11/shorter-certs-certbot)
and [short-lived certificate profile](https://letsencrypt.org/docs/profiles/).
Standard Certbot files under `/etc/letsencrypt/live/<IP>/`
are relative symlinks into `../../archive/...`, which do **not** resolve inside
the Nginx container namespace.

Issue the certificate before starting Nginx (so port `80` is free for
standalone HTTP-01 verification) and dereference the certificates into
`/etc/giga/tls`. Set `GIGA_HOST` to the Droplet's actual public IPv4:

```bash
export GIGA_HOST=203.0.113.10 # Replace with the current Droplet IPv4 before running.

sudo certbot certonly --standalone --non-interactive --agree-tos \
  --register-unsafely-without-email \
  --preferred-profile shortlived --ip-address "$GIGA_HOST"

sudo install -d -m 0750 -o root -g 101 /etc/giga/tls
sudo cp -L "/etc/letsencrypt/live/$GIGA_HOST/fullchain.pem" /etc/giga/tls/fullchain.pem
sudo cp -L "/etc/letsencrypt/live/$GIGA_HOST/privkey.pem" /etc/giga/tls/privkey.pem
sudo chown root:101 /etc/giga/tls/fullchain.pem /etc/giga/tls/privkey.pem
sudo chmod 0644 /etc/giga/tls/fullchain.pem
sudo chmod 0640 /etc/giga/tls/privkey.pem
```

Create a renewal hook because `infra/docker/nginx/https.conf` redirects all HTTP
traffic (`308`) to HTTPS rather than serving a Certbot webroot:

```bash
sudo tee /etc/letsencrypt/renewal-hooks/pre/giga-stop-nginx.sh >/dev/null <<'EOF'
#!/bin/sh
set -eu
cd /opt/giga && docker compose --env-file .env stop nginx || true
EOF

sudo tee /etc/letsencrypt/renewal-hooks/deploy/giga-sync-tls.sh >/dev/null <<'EOF'
#!/bin/sh
set -eu
for identifier in $RENEWED_DOMAINS; do
  cp -L "/etc/letsencrypt/live/$identifier/fullchain.pem" /etc/giga/tls/fullchain.pem
  cp -L "/etc/letsencrypt/live/$identifier/privkey.pem" /etc/giga/tls/privkey.pem
  chown root:101 /etc/giga/tls/fullchain.pem /etc/giga/tls/privkey.pem
  chmod 0644 /etc/giga/tls/fullchain.pem
  chmod 0640 /etc/giga/tls/privkey.pem
done
EOF

sudo tee /etc/letsencrypt/renewal-hooks/post/giga-start-nginx.sh >/dev/null <<'EOF'
#!/bin/sh
set -eu
cd /opt/giga && docker compose --env-file .env up -d --wait nginx
EOF

sudo chmod +x \
  /etc/letsencrypt/renewal-hooks/pre/giga-stop-nginx.sh \
  /etc/letsencrypt/renewal-hooks/deploy/giga-sync-tls.sh \
  /etc/letsencrypt/renewal-hooks/post/giga-start-nginx.sh

# Verify the package's automatic renewal timer/job and run its staging dry-run.
systemctl list-timers --all | grep -i certbot || grep -R 'certbot renew' /etc/cron.* /etc/crontab
sudo certbot renew --dry-run
```

The Certbot package must provide a scheduled renewal job (systemd timer or
cron). Do not declare TLS ready unless `certbot renew --dry-run` succeeds and
the deploy hook reloads Nginx with the renewed certificate. The certificate
validity is shorter than the seven-day demo window, so check timer health during
the demo.

## 4. Environment Configuration (Secrets Protected)

Clone/checkout the approved exact application revision in `/opt/giga`. Never commit `.env`
files or paste secrets into shell history/logs.

1. Generate base HTTPS environment with public interface bind (`0.0.0.0`):

```bash
cd /opt/giga
node infra/docker/configure.mjs \
  --origin="https://$GIGA_HOST" \
  --tls-dir=/etc/giga/tls \
  --bind-public \
  --output=.env
```

`configure.mjs` writes `.env` (`chmod 600`) with distinct generated PostgreSQL
role passwords (`DB_PASSWORD_ADMIN`, `DB_PASSWORD_MIGRATION`,
`DB_PASSWORD_API`, `DB_PASSWORD_LIFECYCLE`, `DB_PASSWORD_QUOTA`), sets
`NGINX_HOSTS_FILE=.env.nginx.conf` for strict `Host` header validation, and
sets `GIGA_BIND_IP=0.0.0.0`.

2. Enable real Gemini Chat in `.env` cleanly using your editor (`nano .env` or
protected secret injection; never echo keys to logs):

```dotenv
CHAT_ENABLED=true
# Provide either a single key or a JSON key pool (not exposed to clients):
GEMINI_API_KEY=<server-only-gemini-api-key>
# GEMINI_API_KEYS='["<key-1>","<key-2>"]'
CHAT_MODEL_ID=gemini-3.1-flash-lite
CHAT_MAX_OUTPUT_TOKENS=1024
# Optional Chat limits shown at their defaults:
# CHAT_MAX_PROMPT_BYTES=16384
# CHAT_REQUESTS_PER_MINUTE=20
# CHAT_MAX_ACTIVE_PER_USER=2
# CHAT_PROVIDER_TIMEOUT_MS=85000
```

| Setting | Accepted range | Scope |
| --- | --- | --- |
| `CHAT_MAX_OUTPUT_TOKENS` | 1–2,048 tokens | Maximum requested output per generation |
| `CHAT_MAX_PROMPT_BYTES` | 1–16,384 UTF-8 bytes | User prompt input |
| `CHAT_REQUESTS_PER_MINUTE` | 1–120 requests | Per authenticated user per API process |
| `CHAT_MAX_ACTIVE_PER_USER` | 1–8 generations | Per authenticated user across API processes sharing PostgreSQL |
| `CHAT_PROVIDER_TIMEOUT_MS` | 1,000–85,000 ms | Provider timeout |

Provider quota and billing limits are configured separately in the provider
account. The application controls bound requests, concurrent work, and each
generation.

To enable BYOK on a new installation, store a stable 32-byte random encryption
key in the private `.env` file under `CREDENTIAL_ENCRYPTION_KEY`. Generate it
once without printing it, and preserve it with the deployment secrets so that
stored user credentials can still be decrypted after recovery.

```bash
if ! grep -q '^CREDENTIAL_ENCRYPTION_KEY=' .env; then
  GIGA_BYOK_KEY="$(openssl rand -base64 32)" &&
    printf '\nCREDENTIAL_ENCRYPTION_KEY=%s\n' "$GIGA_BYOK_KEY" >> .env
  unset GIGA_BYOK_KEY
fi
```

Keep `AGENT_CLOUD_EXECUTION_ENABLED='false'` in `compose.yaml`. Startup will
fail closed if privileged DB credentials or Agent Cloud switches are injected
into the `api` container.

## 5. Build, Migrate, and Start

```bash
cd /opt/giga
docker compose --env-file .env config --quiet
docker compose --env-file .env up -d --build --wait
docker compose --env-file .env ps -a
```

Verify:

- `migrate` container completed with `Exited (0)`.
- `postgres`, `api`, and `nginx` are `running` and `healthy`. API container health uses
  the [private database readiness check](OBSERVABILITY_V1.md).
- Health check succeeds externally:

```bash
curl --fail "https://$GIGA_HOST/health"
```

Expected JSON:

```json
{"status":"ok","service":"giga-api","timestamp":"..."}
```

## 6. Post-Deploy Smoke Verification

Run the automated HTTPS live acceptance suite from an operator machine (writes
sanitized JSON report outside the Git repository, with zero cookies or secrets):

```bash
GIGA_LIVE_CLOUD_SMOKE=1 node infra/docker/tests/cloud-demo-smoke.mjs \
  --origin="https://$GIGA_HOST" \
  --live-chat \
  --cleanup \
  --output="/tmp/giga-cloud-smoke-$(date -u +%Y%m%dT%H%M%SZ).json"
```

This checks:

- HTTP -> HTTPS `308` redirect and Nginx rejection of untrusted `Host` headers.
- Strict security headers (`Strict-Transport-Security`, `Content-Security-Policy`, `Cache-Control: no-store` on HTML routes) and SPA deep links.
- CSRF enforcement (`403` on missing or foreign `Origin`).
- Disposable dual-account register/login, HttpOnly/SameSite/Secure cookie attributes, cross-account conversation isolation (`404`), and logout invalidation (`401`).
- Agent Cloud capability remains explicitly unavailable (`cloudRuntime.available === false`).
- Real Gemini Chat SSE streaming, conversation reload persistence, mid-stream Stop, Retry, and Regenerate.

## 7. Encrypted Off-host Backup and Disposable Restore

The owner-approved destination is the operator's Windows workstation at
`%USERPROFILE%\GigaBackups`. Use [age](https://github.com/FiloSottile/age) to
encrypt on the Droplet before transferring with SSH/SCP. Keep only the encrypted
archive in the destination directory; keep the age identity outside that
directory and outside Git. The owner must keep and test a separate recovery copy
of the identity offline before relying on any backup.

Create the age identity once on the Windows operator workstation. Restrict the
identity file and backup directory to the owner account. Never copy the private
identity to the Droplet or include it with backups:

```powershell
$KeyDir = Join-Path $env:USERPROFILE '.config\giga-backup'
$BackupDir = Join-Path $env:USERPROFILE 'GigaBackups'
New-Item -ItemType Directory -Force -Path $KeyDir, $BackupDir | Out-Null
$AgeIdentity = Join-Path $KeyDir 'identity.txt'
icacls $KeyDir /inheritance:r /grant:r "${env:USERNAME}:(OI)(CI)F"
icacls $BackupDir /inheritance:r /grant:r "${env:USERNAME}:(OI)(CI)M"
age-keygen -o $AgeIdentity
age-keygen -y $AgeIdentity
```

Store the public `age1...` recipient shown by `age-keygen -y` on the Droplet at
`/etc/giga/backup-age-recipient` (public key only). Keep the identity file and
its separate owner-controlled recovery copy offline and verify decryption before
the demonstration. Loss of every private identity copy makes these archives
unrecoverable.

Run this backup from the operator workstation once per UTC day and once more
immediately before the demonstration. Keep the workstation online for the
transfer; a missed daily run violates the proposed 24-hour RPO. No backup
schedule or successful encrypted copy is claimed until it is configured and
observed.

Take the daily or pre-demo backup and encrypt it before transfer:

```bash
set -eu
umask 077
sudo install -d -m 0700 -o "$USER" -g "$USER" /var/backups/giga
GIGA_DUMP="/var/backups/giga/giga-$(date -u +%Y%m%dT%H%M%SZ).dump"
sh infra/docker/backup.sh --env-file .env "$GIGA_DUMP"
AGE_RECIPIENT="$(sudo cat /etc/giga/backup-age-recipient)"
case "$AGE_RECIPIENT" in age1*) ;; *) echo 'Invalid age recipient.' >&2; exit 1 ;; esac
test ! -e "$GIGA_DUMP.age"
age -r "$AGE_RECIPIENT" -o "$GIGA_DUMP.age" "$GIGA_DUMP"
test -s "$GIGA_DUMP.age" && test "$(cat "$GIGA_DUMP.status")" = complete
rm -f -- "$GIGA_DUMP"
```

From the Windows workstation, copy the encrypted archive and completion sidecar
using the dedicated SSH key. Replace the example host/user with the verified
Droplet endpoint and operator SSH account that has Docker access:

```powershell
$BackupDir = Join-Path $env:USERPROFILE 'GigaBackups'
$GigaHost = '<DROPLET_IPV4>'
$GigaUser = '<OPERATOR_USER>'
$SshKey = Join-Path $env:USERPROFILE '.ssh\giga-do-academic-demo-ed25519'
$Stamp = '<UTC_TIMESTAMP>'
$RemoteBase = "/var/backups/giga/giga-$Stamp.dump"
$LocalBase = Join-Path $BackupDir "giga-$Stamp.dump"
scp -i $SshKey "${GigaUser}@${GigaHost}:$RemoteBase.age" "$LocalBase.age"
scp -i $SshKey "${GigaUser}@${GigaHost}:$RemoteBase.status" "$LocalBase.status"
```

Confirm the local sidecar says `complete`, the encrypted archive is non-empty,
and the backup directory ACL is owner-only. Retain backups through the
owner-approved retention date. Do not store an unencrypted dump in
`GigaBackups`.

For disposable restore, decrypt on the Windows workstation into a restricted
temporary file, transfer it to the Droplet over SSH, and use the existing
restore script. This never targets or drops the configured live `giga` database:

```powershell
$BackupDir = Join-Path $env:USERPROFILE 'GigaBackups'
$AgeIdentity = Join-Path $env:USERPROFILE '.config\giga-backup\identity.txt'
$RestoreDump = Join-Path $env:TEMP "giga-restore-$Stamp.dump"
age -d -i $AgeIdentity -o $RestoreDump "$LocalBase.age"
scp -i $SshKey $RestoreDump "${GigaUser}@${GigaHost}:/var/backups/giga/restore-$Stamp.dump"
ssh -i $SshKey "${GigaUser}@${GigaHost}" "cd /opt/giga && sh infra/docker/restore-disposable.sh --env-file .env /var/backups/giga/restore-$Stamp.dump"
Remove-Item -LiteralPath $RestoreDump
```

Record the disposable database name, verify grants with
`infra/docker/postgres/roles-check.sql` using `giga_admin`, check fixture rows,
record elapsed recovery time, then remove only the temporary restore dump and
use the [local rehearsal cleanup procedure](IAAS_LOCAL_DOCKER_V0.1.md#backup-and-recovery).
Do not delete the live Droplet or PostgreSQL volume before the owner-approved
end time and a passing encrypted backup and restore.

## 8. Logs, Troubleshooting, and Rollback

Inspect redacted operational logs (never dump `.env` or container `Config.Env`):

```bash
docker compose --env-file .env ps -a
docker compose --env-file .env logs --tail=200 api
docker compose --env-file .env logs --tail=200 migrate nginx postgres
```

| Symptom | Likely Cause | Fix |
| --- | --- | --- |
| `api` fails to start after `migrate` exits non-zero | DB password mismatch with existing volume or failed SQL migration | Inspect `docker compose logs migrate`; never run `down -v` on live data; restore password or fix forward migration |
| `api` refuses boot claiming missing Chat config | `CHAT_ENABLED=true` without valid `GEMINI_API_KEY`/`GEMINI_API_KEYS` + `CHAT_MODEL_ID` | Verify non-empty key and model (`gemini-3.1-flash-lite`) in `.env`; rebuild/recreate `api` |
| Nginx fails to start on `:443` with TLS open error | `/etc/giga/tls` contains unresolved symlinks or wrong file permissions (`UID 101` cannot read) | Re-run dereferenced `cp -L` and `chown root:101` / `chmod 640 privkey.pem` |
| Browser login succeeds but subsequent POST returns `403 CSRF` | Mismatched browser URL vs `PUBLIC_ORIGIN` or missing TLS termination host | Re-run `configure.mjs --from=.env --output=.env.next --origin=https://<actual-host> --tls-dir=/etc/giga/tls --bind-public` |
| Chat stream buffers instead of token-by-token delivery | External CDN/reverse-proxy buffering in front of Nginx | Confirm DNS points directly to Droplet Nginx (`80`/`443`) or disable upstream response buffering for `/api/` |
| Bad release regression after deploy | Regression in newly deployed commit | `git checkout <last-known-good-sha> && docker compose --env-file .env up -d --build --wait` (forward-safe; inspect schema first if new migrations ran) |

Never run `docker compose down -v` against an active deployment environment—it
deletes the persistent PostgreSQL volume.
