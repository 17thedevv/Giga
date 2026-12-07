# Giga

Giga is a TypeScript web application with two separate experiences: GigaChat for
conversational assistance and GigaAgent for workspace tasks.

## GigaChat

The current release candidate implements authenticated, persistent multi-turn
conversations with streamed responses, model and supported reasoning controls,
Stop, Retry and Regenerate actions, conversation search/rename/delete, safe
Markdown rendering, Skills, personalization, and Bring Your Own Key (BYOK)
credential management. Provider credentials stay server-side; BYOK values are
encrypted at rest and are not returned to the browser.

The public academic demo is available at
[gigachat.44b7bb0c.sslip.io](https://gigachat.44b7bb0c.sslip.io/)
during its approved window. Use synthetic, non-sensitive demonstration data only.
The deployed application has verified authentication, persistence, Settings,
Skills and desktop/mobile checks. Platform-funded Gemini dispatch is currently
unavailable while historical usage is reconciled; its acceptance budget remains
uninitialized. BYOK credential configuration remains available, with no claim of
verified live generation in this release. Streaming and generation controls have
automated regression evidence; live AI acceptance remains unverified.
see the [release report](docs/release/GIGA_FINAL_RELEASE_REPORT.md)
and [acceptance checklist](docs/release/GIGA_ACCEPTANCE_CHECKLIST.md).

## GigaAgent

The Agent workspace and history interface uses authenticated real API data.
Run execution, Ask, Plan, Execute and Cloud runtime remain unavailable under
server capability gates. The application does not substitute simulated runs or
production Demo fixtures. See the [proposed Agent architecture](docs/architecture/GIGA_AGENT_ARCHITECTURE_V0.2.md)
and [ADR-003](docs/decisions/ADR-003-agentic-workspace-and-isolated-runtime.md).

## Technology and deployment

Giga uses React and Vite, a Node.js/TypeScript Hono API, PostgreSQL, and
Server-Sent Events. The repository includes a Docker Compose deployment design
with Nginx, a one-shot migration service, separated PostgreSQL roles, persistent database storage, and backup and disposable-restore scripts. The existing DigitalOcean deployment runs revision `da900072fa84ecf977ecbaa6acaa9fe805551203`, migrations001–024. Self-managed PostgreSQL is restricted to the bounded academic demo, with encrypted off-host backups and verified restore; this is not a customer-production durability claim. See the [current deployment evidence](docs/release/GIGA_LIVE_DEPLOYMENT_EVIDENCE.md) and the [final operator checklist](docs/cloud/runbooks/DO_FINAL_OPERATOR_CHECKLIST_V1.md).
The current deployment status and outstanding acceptance gates are recorded in the [cloud runbooks](docs/cloud/runbooks/README.md),
[DigitalOcean deployment guide](docs/release/GIGA_DIGITALOCEAN_DEPLOYMENT_GUIDE.md), and
[deployment evidence](docs/release/GIGA_LIVE_DEPLOYMENT_EVIDENCE.md).

The API v0.1 contract remains **DRAFT** pending joint review, contract tests,
and deployed browser verification. The release candidate and evidence are
tracked in [`docs/release/`](docs/release/GIGA_FINAL_COMPLETION_PLAN.md).
