# Cloud Runbooks

This folder will contain reproducible instructions for deployment, health checks, incident response and rollback.

## Required runbook fields
- Purpose and owner, reviewer/cross-trainee.
- Environment and commit SHA; prerequisites and permissions.
- Safe step-by-step commands / cloud console steps.
- Expected results with verification checks.
- Failure symptoms, diagnosis, safe rollback and cost notes.
- Sanitized screenshot/log evidence and Linear issue links.

## Demo deployment

- [Local IaaS-ready Docker stack](IAAS_LOCAL_DOCKER_V0.1.md) — local-only DRAFT, tracked by 17T-92; [container evidence](../../evidence/17T-92-local-iaas.md).
- [DigitalOcean final operator checklist](DO_FINAL_OPERATOR_CHECKLIST_V1.md) — owner approvals and deployment acceptance gates.
- [DigitalOcean Droplet Docker deployment runbook](DO_DROPLET_DEPLOY_V1.md) — release-candidate procedure for Giga Cloud Demo v1, tracked by 17T-12; [architecture overview](../GIGA_CLOUD_DEMO_V1_ARCHITECTURE.md), [demo script](../GIGA_CLOUD_DEMO_V1_SCRIPT.md), and [readiness evidence](../../evidence/17T-12-cloud-demo-v1.md).
- [Render deployment and verification runbook](RENDER_API_DEPLOY_V0.1.md) — historical DRAFT, tracked by 17T-12; [historical Render evidence](../../evidence/17T-12-demo-deployment.md).

**Status:** no live DigitalOcean deployment. The owner approved a USD 20 inclusive maximum and supplied the seven-day dates, teardown condition, operator, SSH-source policy, direct-IP TLS alternative, Gemini request/token ceilings, and encrypted Windows backup destination. Independent PR/ADR reviews, D16, Gemini project credentials/provider controls, key recovery, and live acceptance remain pending.
