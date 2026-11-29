# Giga DigitalOcean deployment guide

**Status:** Prepared; deployment is not authorized or live as of 2026-11-30.

See the [consolidated operator checklist](../cloud/runbooks/DO_FINAL_OPERATOR_CHECKLIST_V1.md) and [proposed academic-demo storage decision](../decisions/ADR-009-academic-demo-storage-boundary.md).

**Repository branch at preflight:** `build/17t-12-release-closure`.
**Runtime source verified:** `ddc752c95b5d09b67d3131545e3f02fca042f40f`.

This guide describes the existing Compose-based Giga Cloud Demo v1 deployment.
It does not claim that a Droplet, domain, TLS certificate, Gemini request, or
production database exists. Follow the [canonical DigitalOcean runbook](../cloud/runbooks/DO_DROPLET_DEPLOY_V1.md)
for the full certificate renewal, environment, firewall, backup, restore, and
rollback procedures. That runbook contains details deliberately not repeated
here.

## Preflight result

The authenticated DigitalOcean account was reviewed read-only on 2026-11-30.
Billing showed $0.00 month-to-date usage and a $0.00 estimated November balance.
The displayed $5.00 credit is labeled **Inference Cloud Trial** and expires
2027-01-31; do not count it as Droplet or hosting credit. The Inference & Agents
wallet showed $0.00 available. The Droplets page showed its introductory
“Droplets in minutes” page, and the default project showed its welcome state
with no attached resources. No Droplet or hosting URL was found. These checks
do not prove that every resource category in the account is empty.

No budget approval, hostname/DNS record, operator SSH key, Gemini API key or
provider spend limit was provided. No paid resource was created. The account
preflight is recorded in [live deployment evidence](GIGA_LIVE_DEPLOYMENT_EVIDENCE.md).

## Cost estimate and target

The public DigitalOcean pricing page listed the Basic Droplet 2 vCPU / 4 GiB
configuration at **$24/month** or **$0.03571/hour**, with 80 GiB SSD and 4,000
GiB outbound transfer included, when checked on 2026-11-30. This is a planning
estimate only; it is not an account quote or approved spend limit. Singapore
(SGP1) appeared in the provider's availability list. Check the account's
region/plan selector again before ordering. [Droplet pricing](https://www.digitalocean.com/pricing/droplets) ·
[Droplet availability](https://docs.digitalocean.com/products/droplets/details/availability/).

Budget separately for off-host storage, domain registration, Gemini usage, and traffic beyond included transfer. DigitalOcean Spaces is listed at $5/month for its base subscription; with the $24 Droplet the proposed base subtotal is $29/month before taxes, domain or Gemini. The $30 proposal therefore needs an inclusive owner-approved ceiling that covers all applicable charges. The public page lists
weekly Droplet backups at 20% of Droplet cost, daily backups at 30%, and
snapshots at $0.06/GB-month. DigitalOcean Cloud Firewalls have no additional
charge. Platform metrics are not billable ingestion, while logs/traces can
exceed the included allowance and incur charges. [Droplet pricing](https://www.digitalocean.com/pricing/droplets) ·
[Firewall pricing](https://docs.digitalocean.com/products/networking/firewalls/details/) ·
[Insights pricing](https://docs.digitalocean.com/products/insights/details/pricing/).

The proposed host is Ubuntu 24.04 LTS, 2 vCPU, 4 GiB RAM in Singapore, with
Docker Compose, Nginx, PostgreSQL, and a public HTTPS hostname. This size has
not been load-tested. The Compose Postgres volume is self-managed; repository
invariant INV-05 calls for managed durable storage in production. Obtain a
reviewed storage-policy decision before treating this as production-ready.

## Required gates before deployment

All of the following are still open:

1. Approve the recurring Droplet and associated service budget.
2. Provide an approved domain/hostname and DNS control, or a reviewed trusted
   TLS alternative.
3. Provide a dedicated operator SSH public key and confirm off-host encrypted
   backup storage.
4. Provide a server-only Gemini key and provider account spend/quota limits for
   a bounded demo; the application request limits are not a billing cap.
5. Complete PR #49 independent review, D16 startup/restore rehearsal, and
   exact-candidate repository CI.
6. Review the production storage policy against INV-05.
7. Confirm `AGENT_CLOUD_EXECUTION_ENABLED` remains `false`.

## Deployment procedure after approval

Use the exact reviewed release candidate in `/opt/giga`; do not deploy an
unreviewed local working tree. The repository's current runbook is the source
for firewall, TLS renewal, secrets and recovery steps. Its actual command
sequence is:

1. Configure the reviewed hostname and dereferenced TLS files as described in
   Section 3 of the runbook. The certificate command uses Certbot standalone
   HTTP-01, then copies `fullchain.pem` and `privkey.pem` into `/etc/giga/tls`
   with restricted ownership and permissions.
2. Create the private environment file with the checked-in configurator:

   ```bash
   cd /opt/giga
   node infra/docker/configure.mjs \
     --origin="https://$GIGA_DOMAIN" \
     --tls-dir=/etc/giga/tls \
     --bind-public \
     --output=.env
   ```

3. Put approved provider credentials into `.env` using a protected editor or
   secret injection. Never put credentials in this guide, shell history, Git,
   screenshots, or logs. Use the exact variable names documented in Section 4
   of the runbook. Keep Agent execution disabled.
4. Validate the Compose file, then build/start the stack and wait for health:

   ```bash
   docker compose --env-file .env config --quiet
   docker compose --env-file .env up -d --build --wait
   docker compose --env-file .env ps -a
   curl --fail "https://$GIGA_DOMAIN/health"
   ```

   PostgreSQL and the API are private; only SSH, HTTP redirect, and HTTPS
   ingress should be reachable publicly. The migration service must exit 0;
   Postgres, API, and Nginx must be healthy.
5. Run the existing bounded live smoke suite from an operator workstation only
   after provider budget approval. It exercises authentication, account
   isolation, cookies/CSRF, Agent gate, and real Gemini SSE, Stop, Retry,
   Regenerate, and persistence:

   ```bash
   GIGA_LIVE_CLOUD_SMOKE=1 node infra/docker/tests/cloud-demo-smoke.mjs \
     --origin="https://$GIGA_DOMAIN" \
     --live-chat \
     --cleanup \
     --output="/tmp/giga-cloud-smoke-$(date -u +%Y%m%dT%H%M%SZ).json"
   ```

6. Create a backup and restore it into a disposable database using the existing
   scripts. Preserve the production database and volume; never use `down -v`:

   ```bash
  sudo install -d -m 0700 -o "$USER" -g "$USER" /var/backups/giga
   GIGA_DUMP="/var/backups/giga/giga-$(date -u +%Y%m%dT%H%M%SZ).dump"
   sh infra/docker/backup.sh --env-file .env "$GIGA_DUMP"
   sh infra/docker/restore-disposable.sh --env-file .env "$GIGA_DUMP"
   ```

Record actual plan, region, monthly estimate, deployed source SHA, smoke result,
monitoring, backup/restore result, timestamp and operator in the evidence file.
Do not change its status to LIVE VERIFIED until public HTTPS acceptance and
operational recovery have actually passed.
