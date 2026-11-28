# Giga Cloud Demo v1 — Architecture & Security Boundaries

This document summarizes the target deployment topology for **Giga Cloud Demo v1**
(single DigitalOcean Droplet + Docker Compose) as verified against the release
candidate codebase (`compose.yaml`, `infra/docker/*`, `apps/api`, `apps/web`).

## Topology Overview

```mermaid
flowchart LR
    User["Browser Client<br/>HTTPS :443 / HTTP :80"] --> UFW["Droplet UFW Firewall<br/>Allow 22, 80, 443 Only"]
    UFW --> Nginx["Nginx Edge Container<br/>UID 101 | Host Allowlist | HSTS + CSP<br/>proxy_buffering off for SSE"]
    Nginx -->|"Same-Origin / + /api/v1"| API["Hono API + Static Web UI<br/>Node 22 non-root :3000<br/>MIGRATION_MODE=external<br/>Role: giga_runtime only"]
    Migrate["One-Shot Migration Job<br/>Exits 0 before API starts<br/>Role: giga_migration only"] -->|"Applies 001..017"| PG["PostgreSQL 16 Container<br/>Internal Docker Network Only :5432<br/>Volume: pg_data"]
    API -->|"Parameterized SQL"| PG
    API -->|"HTTPS Outbound (Server-Only Key)"| Gemini["Google Gemini API<br/>CHAT_ENABLED=true"]
    API -.->|"Explicitly Disabled in v1"| Sandbox["Agent Cloud Sandbox / E2B<br/>cloudRuntime.available = false"]
```

## Key Security & Operational Boundaries

1. **Same-Origin Ingress & Strict HTTP Security Headers (`infra/docker/nginx/common.conf`, `https.conf`)**
   - Nginx binds `80` (HTTP -> `308` HTTPS redirect) and `443` (TLS 1.2/1.3).
   - Every ingress listener validates `Host` against an explicit per-environment allowlist (`NGINX_HOSTS_FILE`); unknown `Host` values drop immediately (`444`).
   - Enforces `Strict-Transport-Security`, strict `Content-Security-Policy` (`default-src 'self'`, `script-src 'self'`, `connect-src 'self'`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, and `Cache-Control: no-store`. All frontend fonts, CSS, SVGs, and icons are self-hosted inside the built Vite bundle (`apps/web/dist`), requiring zero external font/CDN origins.
   - `proxy_buffering off`, `gzip off`, `proxy_cache off`, and HTTP/1.1 keepalive pass SSE chunks directly from Hono to the browser without waiting for stream completion.

2. **Database Role & Credential Separation (`compose.yaml`, `infra/docker/postgres/init.sh`, migration `017`)**
   - `postgres` has zero published host ports and sits on an internal Docker network.
   - `migrate` runs first with `DB_PASSWORD_MIGRATION` (`giga_migration`), executes SQL migrations `001`–`017`, and exits (`0`) before `api` starts (`condition: service_completed_successfully`).
   - `api` receives **only** `DB_PASSWORD_API` (`giga_runtime`), never migration, quota-finalizer, or lifecycle-finalizer credentials (`infra/docker/start.mjs` enforces fail-closed checks).
   - Startup checks confirm `schema_migrations` version `17` is present, runtime lacks `CREATE` on `public`, and CRUD permissions cover application tables. Default future-table privileges for `giga_migration` are revoked (`017` + `init.sh`), requiring explicit table grants.

3. **Application Security & Persistence**
   - Cookie auth uses `HttpOnly`, `SameSite=Lax`, and `Secure` (under HTTPS), paired with Origin/Referer CSRF validation on state-changing routes.
   - Users only access their own conversations (`owner_id` / `user_id` scoping; cross-account probes return `404`).
   - Chat streaming executes through Hono `TransformStream` + Postgres `chat_generations` (`PostgresGenerationRepository`), persisting user messages, assistant outputs, cancellation intent (`Stop`), and `retry` / `regenerate` turn variants.
   - API keys (`GEMINI_API_KEY` or `GEMINI_API_KEYS`) stay strictly server-side in `.env`.

4. **Agent Cloud Disabled & Honest Scope Limits**
   - `AGENT_CLOUD_EXECUTION_ENABLED` stays locked to `'false'`; `GET /api/v1/agent/capabilities` returns `cloudRuntime.available === false`, and `start.mjs` rejects cloud execution tokens or switches.
   - **Demo Persistence Boundary:** Cloud Demo v1 uses a single-Droplet Docker named volume (`pg_data`) backed up with `infra/docker/backup.sh` and tested with `restore-disposable.sh`. Per [INV-05](../architecture/INVARIANTS_V0.1.md), hosted SaaS production still requires managed storage / off-host durability policy approval.
