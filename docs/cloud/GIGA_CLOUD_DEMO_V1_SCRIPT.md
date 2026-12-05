# Giga Cloud Demo v1 — Live Demonstration Script (3–5 Minutes)

Pre-demo check (run 15 minutes before presenting, never show `.env` or secrets):

1. `curl --fail https://<domain>/health` returns `{"status":"ok","service":"giga-api",...}`.
2. `docker compose --env-file .env ps -a` shows `migrate` `Exited (0)` and `postgres`, `api`, `nginx` `healthy`.
3. `GIGA_LIVE_CLOUD_SMOKE=1 node infra/docker/tests/cloud-demo-smoke.mjs --origin=https://<domain> --live-chat --cleanup` passes cleanly.
4. Keep two prepared disposable demo accounts ready in separate incognito/profile browser windows (or register Account A live and switch to Account B).

---

## Step-by-Step Presenter Flow

### 1. Public HTTPS Access & Auth Session Protection (0:00 – 0:50)
- Open `https://<domain>/` in a clean browser window.
- Point out HTTPS padlock, redirection to `/login` when unauthenticated, and zero console/CSP errors.
- Log in (or register live) as **Demo User A**.
- Mention security posture briefly: HttpOnly/SameSite/Secure cookie session, same-origin Nginx TLS termination, CSRF Origin enforcement, internal-only Postgres.

### 2. Real Gemini Chat Streaming & Incremental Delivery (0:50 – 1:40)
- Start a new conversation and send a factual question (e.g., *"Summarize three operational benefits of health checks behind a reverse proxy in concise bullet points."*).
- Point out immediate SSE incremental token streaming (`message.started` -> `message.delta` -> `message.completed`), rendered smoothly without buffering behind Nginx.

### 3. Stop, Retry, and Regenerate (1:40 – 2:35)
- Send a longer prompt (e.g., *"Write a detailed 20-step Linux server hardening checklist."*).
- Click **Stop** mid-stream after several lines appear; verify generation stops promptly and persists the stopped state.
- Click **Retry** on that interrupted turn and watch the assistant stream cleanly to completion.
- Click **Regenerate** to produce an alternate variant cleanly.

### 4. Conversation Persistence & Reload Recovery (2:35 – 3:05)
- Hard-refresh the browser (`Ctrl+R` / `F5`) directly on `/chat/<conversationId>`, or navigate back to `/chat` and reopen the conversation from the left sidebar.
- Confirm both messages and conversation history reload identically from PostgreSQL.

### 5. Account Isolation & Disabled Agent Guardrail (3:05 – 3:45)
- Navigate to **Agent** (`/agent`) in the UI: confirm the workspace honestly shows cloud sandbox execution is unavailable/disabled for Demo v1 (no fake execution, clear capability boundary).
- Log out as User A (or switch to Private Window with **Demo User B**): confirm User A's conversations are absent from User B's sidebar and direct navigation to User A's conversation URL is isolated (`404`/not accessible).
- Also confirm logging out clears session immediately and refreshing protected routes returns to `/login`.

### 6. Cloud Operations Evidence (3:45 – 4:30)
- On the SSH terminal (prepared split pane showing **zero secrets**):
  - Show `docker compose --env-file .env ps -a` (migration one-shot job exited `0`; API running unprivileged).
  - Show `docker compose --env-file .env logs --tail=20 api nginx` (clean request/health logs, zero leaked secrets or stack traces).
  - Show the filename output from `backup.sh` and disposable database restoration verification from `restore-disposable.sh`.
