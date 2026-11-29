# Giga known limitations

**As of:** 2026-11-30 · **Candidate:** `ddc752c95b5d09b67d3131545e3f02fca042f40f`

## Release blockers

- **No current deployment:** the candidate has no public URL or deployed FE/API SHA. No cloud resources were provisioned in this sprint.
- **No live-provider acceptance:** all Chat browser streaming used a deterministic local fixture; no Gemini/provider response was requested. Real-provider error, latency, quota and cost behavior remain unverified.
- **No public browser acceptance:** deployed HTTPS cookies, CSRF/CORS, session invalidation, account A/B isolation, cloud persistence/restart and secret redaction have not been tested on this exact candidate.
- **No current-candidate CI:** the branch was not pushed. Local tests pass, but there is no GitHub Actions status for the candidate SHA.
- **Docker and restore are unverified on current SHA:** Docker/Podman were unavailable locally. PR #49's CI ran against `01c21d242614120dfcf9ec90b12429817fbdd2a7`, not this candidate; its artifact expired on 2026-11-23. The independent D16 startup/restore drill remains pending.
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
- PR #53 remains a separate open Draft stacked on PR #49 and is not included in this candidate.
- PR #54 remains open and Draft, Agent-only, and outside the GigaChat release candidate.
- Linear 17T-12 and 17T-92 remain In Progress; 17T-87 remains Todo; 17T-54 remains In Review. Browser E2E issue 17T-65 is now In Progress with partial local evidence; Agent journey coverage, repeated stable runs, CI artifact, issue branch/PR and review remain outstanding.
- The final native browser evidence is split: the Chat-disabled profile passed in a two-profile run; after fixing stale fixture-profile selectors, the deterministic provider profile passed separately. The two profiles were not rerun together after the fixes.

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
