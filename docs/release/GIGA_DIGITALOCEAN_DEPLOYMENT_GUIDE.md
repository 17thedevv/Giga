# Giga DigitalOcean deployment guide

**Status:** Owner approved a USD 20 inclusive maximum for the 2026-11-30–2026-12-07 UTC academic demo, superseding the earlier USD 40 figure. Deployment remains blocked and is not live as of 2026-11-30.

See the [consolidated operator checklist](../cloud/runbooks/DO_FINAL_OPERATOR_CHECKLIST_V1.md) and [proposed academic-demo storage decision](../decisions/ADR-009-academic-demo-storage-boundary.md).

**Repository branch at preflight:** `build/17t-12-release-closure`.
**Runtime source verified:** `ddc752c95b5d09b67d3131545e3f02fca042f40f`.

This guide describes the existing Compose-based Giga Cloud Demo v1 deployment.
It does not claim that a Droplet, TLS certificate, Gemini request, or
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

The owner approved a USD 20 inclusive seven-day demo budget and the bounded
academic storage policy, with deployment still gated on independent review and
verification. The owner supplied the dates, deletion-after-backup condition,
SSH /32 policy, direct-IP trusted TLS alternative, Gemini request/token limits,
and Windows encrypted backup destination. No paid resource was created. Gemini
project credentials/provider controls, key recovery, D16, and formal reviews
remain pending. See [live deployment evidence](GIGA_LIVE_DEPLOYMENT_EVIDENCE.md).

## Cost estimate and target

The public DigitalOcean pricing page listed the Basic Droplet 2 vCPU / 4 GiB
configuration at **$24/month** or **$0.03571/hour**, with 80 GiB SSD and 4,000
GiB outbound transfer included, when checked on 2026-11-30. Seven days of
continuous runtime is about $6 at that list rate. This is not an account quote.
The owner approved an inclusive USD 20 maximum for the seven-day demo, including
up to USD 5 for Gemini; the earlier USD 40 figure is superseded. Singapore
(SGP1) appeared in the provider's availability list. Check the account's
region/plan selector again before ordering. [Droplet pricing](https://www.digitalocean.com/pricing/droplets) ·
[Droplet availability](https://docs.digitalocean.com/products/droplets/details/availability/).

The USD 20 maximum includes taxes, Gemini and any applicable transfer charges;
the approved plan uses no domain purchase. The listed Droplet and Gemini
ceilings do not guarantee provider-side hard caps.
The owner did not approve DigitalOcean Spaces, managed databases, Droplet
backups, snapshots, or other paid services. DigitalOcean Cloud Firewalls and
Monitoring are listed free; log/trace ingestion can incur charges. [Droplet pricing](https://www.digitalocean.com/pricing/droplets) ·
[Firewall pricing](https://docs.digitalocean.com/products/networking/firewalls/details/) ·
[Insights pricing](https://docs.digitalocean.com/products/insights/details/pricing/).

The proposed host is Ubuntu 24.04 LTS, 2 vCPU, 4 GiB RAM in Singapore, with
Docker Compose, Nginx, PostgreSQL, and a public HTTPS hostname. This size has
not been load-tested. The Compose Postgres volume is self-managed; repository
invariant INV-05 calls for managed durable storage in production. Obtain a
reviewed storage-policy decision before treating this as production-ready.

## Required gates before deployment

The owner-approved budget and operational choices are recorded; the following
gates are still open:

1. Confirm the actual order price and no-add-on invoice estimate remain within
   the USD 20 owner ceiling. Delete only at the approved end after verified
   encrypted backup and restore.
2. Confirm the authorized dedicated public SSH key remains registered; detect
   and apply the operator's current IPv4 /32 immediately before firewall setup.
3. Install Certbot 5.4+, issue the approved trusted IP certificate, and pass
   automatic-renewal and Nginx reload checks.
4. Privately configure the owner Gemini credential and verify project quota and
   spending controls before up to 20 bounded acceptance requests (USD 5 owner
   limit; 1,024 output tokens per request, 20,480 combined).
5. Complete formal independent reviews of PR #49, PR #55 and ADR-009; conduct
   and record the independent D16 startup/restart/backup/restore rehearsal; rerun
   required CI on the final reviewed candidate.
6. Complete owner-custodied encryption-key recovery and verify encrypted
   off-host transfer and disposable restore to the approved Windows path.
7. Preserve synthetic-only data, Agent disabled, and the production INV-05
   invariant.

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
     --origin="https://$GIGA_HOST" \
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
   curl --fail "https://$GIGA_HOST/health"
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
     --origin="https://$GIGA_HOST" \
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
