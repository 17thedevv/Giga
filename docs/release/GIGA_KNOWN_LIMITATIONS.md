# Giga known limitations

**As of:** 2026-11-30 · **CI-tested release revision:** `275894658225bc01a31454bc8a783d3307a00a34`

## Release blockers

- **DigitalOcean preflight:** the signed-in account showed $0.00 November usage, $0.00 estimated balance, and a $5.00 Inference Cloud Trial credit; no Droplet was visible in the default project view. The owner superseded the earlier USD 40 proposal with a USD 20 inclusive seven-day maximum and supplied the dates, deletion condition, SSH-source policy, direct-IP TLS alternative, Gemini request/token ceilings and Windows backup destination. The trial credit is not hosting budget. Independent ADR/PR review, D16, Gemini project credential/quota controls, encryption-key recovery, and live deployment checks remain open. See [live deployment evidence](GIGA_LIVE_DEPLOYMENT_EVIDENCE.md).

- **No current deployment:** the candidate has no public URL or deployed FE/API SHA. No cloud resources were provisioned in this sprint.
- **No live-provider acceptance:** all Chat browser streaming used a deterministic local fixture; no Gemini/provider response was requested. Real-provider error, latency, quota and cost behavior remain unverified.
- **No public browser acceptance:** deployed HTTPS cookies, CSRF/CORS, session invalidation, account A/B isolation, cloud persistence/restart and secret redaction have not been tested on this exact candidate.
- **Exact-head CI:** backend, frontend, Git workflow and Docker Compose Actions passed on release revision `2758946`; see exact run links in [test evidence](GIGA_TEST_EVIDENCE.md).
- **Docker and restore:** isolated GitHub Actions passed on the CI-tested release revision, including fresh/016-upgrade migrations through 019, role checks, restart persistence, disposable backup/restore and HTTPS. Docker/Podman remain unavailable locally; the independent D16 startup/restore drill is pending.
- **No independent review:** no human peer review, cross-training sign-off or approval is claimed.

## Product and security scope

- **GigaAgent execution is unavailable.** Cloud Demo hides the unfinished Agent experience; direct links are gated and `AGENT_CLOUD_EXECUTION_ENABLED` is false in the Compose runtime configuration. The Agent UI, control-plane source and migrations are preserved. Demo fixtures do not prove workspace execution, isolation, artifact delivery or persistence.
- **Agent sandbox is proposed.** ADR-003 remains proposed; no arbitrary model-generated command may run on the API host. A real isolated runner requires approved architecture, threat model, permissions, quotas, security evidence and an operator go/no-go.
- **API contracts remain DRAFT.** Neither API v0.1 nor Agent API v0.2 is frozen. W1 joint review, compatibility fixtures and deployed browser checks remain prerequisites.
- **Application usage controls are not a billing cap.** Server-side request, prompt/output, concurrency and timeout controls limit application work. Provider quota, price changes, billing state, and account-wide spend are external; local token counts are approximate/provider-reported usage when available and cannot guarantee a hard external billing ceiling.
- **Live BYOK is not verified.** Credential management and encrypted storage are tested locally, but a real provider request using a user credential was not made. No key was added for these checks.
- **No independent production security review** has reviewed the exact candidate or its deployment configuration.

## Open source and delivery state

- PR #49 remains open and Draft; reviewer and D16 gates remain pending.
- PR #53 remains a separate, diverged Draft stacked on PR #49. The #55 candidate contains newer operations/readiness code and smoke coverage in its own history; broader 17T-87 audit and live Agent cost-reconciliation criteria remain open.
- PR #54 remains open and Draft, Agent-only, and outside the GigaChat release candidate.
- PR #55 is open as Draft with the release materials and smoke assertion fix; independent review remains pending.
- Linear 17T-12 and 17T-92 remain In Progress; 17T-87 remains Todo; 17T-54 remains In Review. Browser E2E issue 17T-65 is now In Progress with partial local evidence; Agent journey coverage, repeated stable runs, CI artifact, issue branch/PR and review remain outstanding.
- On 2026-11-30, the Chat-disabled and deterministic-provider native browser profiles passed together on the runtime source using a disposable PostgreSQL 18 database. This is local fixture evidence only; it does not establish a live provider or cloud deployment.

## Cost and operations assumptions

No public infrastructure or model usage was incurred for the sprint checks, so
there is no measured cloud/provider cost. Compose resource caps are configuration
limits, not a workload benchmark or a supported VM-size recommendation. A real
estimate needs an approved provider/region/plan, database retention, traffic,
model and token volume, bandwidth and backup retention.

Do not use historical CI as proof of the current candidate. Do not perform
production migration, destructive restore, credential rotation or paid
provisioning based on this report. The next acceptance should use an authorized
test environment and a disposable database for migration and recovery checks.
