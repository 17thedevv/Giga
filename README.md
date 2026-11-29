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

These capabilities have local test and exact-revision GitHub Actions evidence.
The candidate has not passed live provider and public deployment acceptance;
see the [release report](docs/release/GIGA_FINAL_RELEASE_REPORT.md)
and [acceptance checklist](docs/release/GIGA_ACCEPTANCE_CHECKLIST.md).

## GigaAgent

Agent UI, control-plane code, fixtures and database migrations are present, but
real Agent execution in an isolated sandbox is not available. Cloud Demo hides
the unfinished Agent experience, direct links are gated, and cloud execution
is configured fail-closed. Demo fixtures are labeled sample data and do not
represent a completed real Agent run. See the [proposed Agent architecture](docs/architecture/GIGA_AGENT_ARCHITECTURE_V0.2.md)
and [ADR-003](docs/decisions/ADR-003-agentic-workspace-and-isolated-runtime.md).

## Technology and deployment

Giga uses React and Vite, a Node.js/TypeScript Hono API, PostgreSQL, and
Server-Sent Events. The repository includes a Docker Compose deployment design
with Nginx, a one-shot migration service, separated PostgreSQL roles, persistent database storage, and backup and disposable-restore scripts. No live DigitalOcean deployment is verified; see the [current deployment evidence](docs/release/GIGA_LIVE_DEPLOYMENT_EVIDENCE.md) and the [final operator checklist](docs/cloud/runbooks/DO_FINAL_OPERATOR_CHECKLIST_V1.md).
The reviewed default project had no attached resource rows, and no hosting budget is approved; the displayed trial credit is for Inference Cloud. See the [cloud runbooks](docs/cloud/runbooks/README.md),
[DigitalOcean deployment guide](docs/release/GIGA_DIGITALOCEAN_DEPLOYMENT_GUIDE.md), and
[deployment evidence](docs/release/GIGA_LIVE_DEPLOYMENT_EVIDENCE.md).

The API v0.1 contract remains **DRAFT** pending joint review, contract tests,
and deployed browser verification. The release candidate and evidence are
tracked in [`docs/release/`](docs/release/GIGA_FINAL_COMPLETION_PLAN.md).
