# DigitalOcean Droplet Deployment Runbook — Giga Cloud Demo v1

Status: Prepared release-candidate deployment procedure for **Giga Cloud Demo v1**
([17T-12](https://linear.app/17thedev/issue/17T-12)). Consolidates the IaaS
Docker Compose stack ([local IaaS runbook](IAAS_LOCAL_DOCKER_V0.1.md)) for
public HTTPS deployment on a single Ubuntu 24.04 DigitalOcean Droplet with real
Gemini Chat enabled and Agent Cloud execution remaining disabled.

No live DigitalOcean provisioning or hosted acceptance is claimed by this
document until an authorized operator executes these steps on a funded Droplet
with DNS and TLS configured and records the live smoke output.

## Pre-Deploy Operator Approval & Authorization Checklist

Do not start cloud provisioning or live deployment until all items below are explicitly approved by the responsible owner/reviewer:

- [ ] **PR #49 & D16 Gate:** Independent human peer review completed on [PR #49](https://github.com/17thedevv/Giga/pull/49) and D16 local startup + disposable restore rehearsal completed and signed off.
- [ ] **GitHub CI Green:** Push release-candidate commits and confirm CI workflows (`Build, Typecheck and Test Backend`, `Frontend CI`, `compose-smoke`, `Validate Git Workflow`) pass on GitHub Actions.
- [ ] **Cloud Budget & Compute Approval:** Account owner authorizes creation and billing of a DigitalOcean Ubuntu 24.04 LTS Droplet (2 vCPU / 4 GiB RAM recommended).
- [ ] **Domain & DNS Ownership:** Public demo hostname approved and `A` record points directly to the Droplet's public IPv4 address (no upstream buffering proxy ahead of Nginx SSE).
- [ ] **Provider Credentials & Cost Limits:** Approved server-only `GEMINI_API_KEY` (or `GEMINI_API_KEYS` pool) and reviewed `CHAT_MODEL_ID` (`gemini-3.1-flash-lite`) with usage/billing cap configured.
- [ ] **Operational Security:** Dedicated operator SSH key (no password SSH), off-host destination for `.dump` backups, and confirmation that `AGENT_CLOUD_EXECUTION_ENABLED` stays `'false'`.
- [x] **Academic-demo storage decision:** The owner conditionally approved [ADR-009](../../decisions/ADR-009-academic-demo-storage-boundary.md) for the bounded non-production demo.
- [ ] Obtain the independent reviewer’s ADR-009 approval and complete its operational fields before using self-managed PostgreSQL. This does not satisfy INV-05 for production; production use still requires managed durable storage.

**Preflight approval pack:** The owner conditionally approved a USD 40 inclusive, seven-day academic-demo plan in [ADR-009](../../decisions/ADR-009-academic-demo-storage-boundary.md). Complete the [operator checklist](DO_FINAL_OPERATOR_CHECKLIST_V1.md), obtain the independent reviewer’s ADR signature, and record dates, retention, SSH source, hostname/TLS, Gemini ceilings, and the operator-controlled encrypted backup destination before provisioning. The listed Droplet price is $0.03571/hour (about $6 for 168 hours); taxes and other costs must fit the approved inclusive total. No Spaces or other paid add-on is approved. Billing alerts are notifications, not hard spending caps.

## 1. Prerequisites and Host Sizing

- **Compute (recommended initial demo baseline):** 1 Ubuntu 24.04 LTS Droplet
  (2 vCPU / 4 GiB RAM recommended so clean Node 22 / TypeScript / Vite image
  builds and runtime container limits fit cleanly; configured container ceilings
  are 768 MiB API, 512 MiB PostgreSQL, 128 MiB Nginx).
- **Storage & Backups:** Persistent block/volume space for Docker images,
  PostgreSQL `pgdata` volume, and encrypted/restricted backups under
  `/var/backups/giga` (copied off-host before demos; see single-VM caveats in
  [Cloud Demo v1 Architecture](../GIGA_CLOUD_DEMO_V1_ARCHITECTURE.md)).
- **DNS:** An `A` record resolving your public demo hostname (for example
  `demo.example.com`) to the Droplet's public IPv4 address.
- **Software on the Droplet:**
  - Docker Engine + Docker Compose v2.30+ (`docker compose version`)
  - Node.js 22+ (`node --version`)
  - Certbot (`certbot --version`)
  - `curl`, `git`, `ufw`
- **Credentials & Approvals:**
  - Approved `GEMINI_API_KEY` or `GEMINI_API_KEYS` JSON array and reviewed
    `CHAT_MODEL_ID` (for example `gemini-3.1-flash-lite`)
  - Explicit human approval for DigitalOcean Droplet budget, DNS hostname, and
    required repository gates (PR #49 independent review and D16 rehearsal).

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

## 3. TLS Certificate Issuance and Dereferencing

`compose.yaml` bind-mounts `${TLS_CERT_DIR}:/etc/nginx/tls:ro` and Nginx runs
as UID `101`. Standard Certbot files under `/etc/letsencrypt/live/<domain>/`
are relative symlinks into `../../archive/...`, which do **not** resolve inside
the Nginx container namespace.

Issue the certificate before starting Nginx (so port `80` is free for
standalone HTTP-01 verification) and dereference the certificates into
`/etc/giga/tls`:

```bash
export GIGA_DOMAIN=demo.example.com

sudo certbot certonly --standalone --non-interactive --agree-tos \
  -m ops@example.com -d "$GIGA_DOMAIN"

sudo install -d -m 0750 -o root -g 101 /etc/giga/tls
sudo cp -L "/etc/letsencrypt/live/$GIGA_DOMAIN/fullchain.pem" /etc/giga/tls/fullchain.pem
sudo cp -L "/etc/letsencrypt/live/$GIGA_DOMAIN/privkey.pem" /etc/giga/tls/privkey.pem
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
for domain in $RENEWED_DOMAINS; do
  cp -L "/etc/letsencrypt/live/$domain/fullchain.pem" /etc/giga/tls/fullchain.pem
  cp -L "/etc/letsencrypt/live/$domain/privkey.pem" /etc/giga/tls/privkey.pem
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
```

## 4. Environment Configuration (Secrets Protected)

Clone/checkout the reviewed release branch in `/opt/giga`. Never commit `.env`
files or paste secrets into shell history/logs.

1. Generate base HTTPS environment with public interface bind (`0.0.0.0`):

```bash
cd /opt/giga
node infra/docker/configure.mjs \
  --origin="https://$GIGA_DOMAIN" \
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
curl --fail "https://$GIGA_DOMAIN/health"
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
  --origin="https://$GIGA_DOMAIN" \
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

## 7. Backup and Disposable Restore Validation

Take a pre-demo backup and verify recovery into a disposable database without
touching the live `giga` database:

```bash
sudo install -d -m 0700 -o "$USER" -g "$USER" /var/backups/giga
GIGA_DUMP="/var/backups/giga/giga-$(date -u +%Y%m%dT%H%M%SZ).dump"
sh infra/docker/backup.sh --env-file .env "$GIGA_DUMP" &&
  sh infra/docker/restore-disposable.sh --env-file .env "$GIGA_DUMP"
```

Record the restored disposable database name from the last line of
`restore-disposable.sh` output, verify grants with `infra/docker/postgres/roles-check.sql`
using `giga_admin`, and verify the disposable fixture row counts.

```bash
read -r -p 'Exact disposable database name from restore: ' GIGA_RESTORE_DB
if [[ "$GIGA_RESTORE_DB" =~ ^giga_restore_test_[0-9a-f]{32}$ ]]; then
  docker compose --env-file .env exec -T postgres \
    psql --username=giga_admin --dbname="$GIGA_RESTORE_DB" --set ON_ERROR_STOP=1 < infra/docker/postgres/roles-check.sql
else
  printf 'Invalid disposable database name.\n' >&2
fi
```

Copy the completed `.dump` and its `.status` file to off-host encrypted storage.
Keep the archive out of Git. Retain the disposable database until its checks
are recorded, then use the [local rehearsal cleanup procedure](IAAS_LOCAL_DOCKER_V0.1.md#backup-and-recovery).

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
