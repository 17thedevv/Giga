# Giga Cloud Demo script

**Status:** Rehearsal outline only; no public deployment exists as of 2026-11-30.
Use only after the deployment gates in the [DigitalOcean guide](GIGA_DIGITALOCEAN_DEPLOYMENT_GUIDE.md)
are complete and the live URL has been verified.

## Before presenting

- Confirm the reviewed source SHA, live URL, HTTPS certificate, health check,
  monitoring, and current billing estimate.
- Use synthetic accounts and synthetic conversation prompts.
- Confirm a bounded Gemini test budget and quota with the account owner.
- Confirm the browser shows `https://` and no secret values are present.
- Confirm Agent execution is disabled. Do not create resources during the demo.
- Keep the [evidence checklist](GIGA_LIVE_DEPLOYMENT_EVIDENCE.md#evidence-screenshots-to-capture-after-an-approved-deployment)
  open for redacted screenshots.

## 7–9 minute walkthrough

### 1. Cloud service and architecture — 1 minute

**Say:** “Giga is hosted on a DigitalOcean Ubuntu Droplet. Nginx terminates
HTTPS and serves the React UI, forwards API requests to Hono, and the API uses
PostgreSQL and a server-side model provider. Agent execution is intentionally
disabled.”

**Show:** The actual Droplet plan/region, Cloud Firewall, HTTPS hostname, and
monitoring dashboard. If these are not present, do not present this as a live
cloud demo.

### 2. Account access — 1 minute

Register or sign in with a prepared synthetic account. Show protected UI and
then sign out. Avoid displaying the account email if it is real. Reopen the
browser session only if session restoration is part of the approved test.

### 3. Chat workflow — 3 minutes

Create a conversation and send one short, harmless prompt under the approved
provider budget. Show the response arriving incrementally, then send one
follow-up. Briefly show model/reasoning controls, conversation history, and the
Stop/Retry/Regenerate controls without repeating unnecessary provider calls.

Clearly state that the stream is a real provider response only when the live
deployment and provider usage record confirm it. A local fixture is not live
Gemini evidence.

### 4. Skills, personalization and recovery — 1–2 minutes

Show a non-sensitive demo Skill and personalization setting, then refresh the
page to demonstrate persistence. Use only synthetic text. Do not enter a
provider key during a public presentation; show masked BYOK metadata only if
the deployment contains a prepared test credential and the operator approved
its use.

### 5. Operations and close — 1–2 minutes

Show healthy Compose services, monitoring, backup status, and the recorded
disposable restore result. Summarize actual hosting/provider costs and any
remaining limitations. State explicitly that no actual number is available if
the billing period has not posted yet.

## Evidence to retain

Record date/time with timezone, deployed SHA, region/plan, redacted cost view,
health result, HTTPS certificate view, synthetic account acceptance, live
provider confirmation, restart persistence, monitoring, backup/restore, and
operator/reviewer. Follow the full screenshot list in the evidence document.
Do not edit the report to say “live verified” until these records exist and
all mandatory acceptance gates pass.
