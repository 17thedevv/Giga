# 17T-67 — limited deployment and academic submission evidence

Verified 2026-12-07, Asia/Bangkok. This records a limited public academic demo on the existing DigitalOcean Droplet. It is not a customer-production or full GigaChat release acceptance.

## Runtime checkpoint

- Source/deployed image revision: `da900072fa84ecf977ecbaa6acaa9fe805551203`.
- Strict-host-key SSH succeeded as the configured `root` account using the existing Windows ED25519 identity. Its fingerprint was verified locally. Windows denied changing the disabled `ssh-agent` service startup mode; direct key authentication worked, so no key replacement, Recovery Console action, firewall change, or broader SSH rule was needed.
- API, Nginx, and PostgreSQL 16 containers reported healthy. Public HTTPS `/login` returned 200 with certificate verification enabled. `/api/health` is not a configured route and returned 404; this is not represented as a health-check pass.
- The host expiry timer is active for `2026-12-14 05:00 UTC` (12:00 ICT). Synthetic data only. The existing Droplet and its firewall/database were retained; no additional cloud resource was created.
- Approved migrations 020–024, encrypted backups, restore verification, and retained-copy rollback evidence are recorded in the [DigitalOcean rollout packet](../../GIGA_V1_DIGITALOCEAN_ROLLOUT.md). No destructive database replacement, paid provider call, platform budget seed/reset, live AI acceptance, or public Cloud Agent Execute occurred. Gemini Platform Key dispatch remains unavailable until complete usage reconciliation and an authorized budget decision.

## Academic package

The private submission package contains a visually reviewed 23-page report (DOCX/PDF), six-page user guide (DOCX/PDF), editable 22-slide presentation with 22 speaker-note pages (PPTX/PDF), an 8:40 spoken script mapped to all 22 slides (1,142 spoken words; DOCX/PDF/Markdown), demo script, 34 defense questions and answers, seven architecture/deployment diagrams, and sanitized browser/deployment evidence. The speech script was rendered and all four pages were visually checked. The final slide render includes the corrected desktop/mobile layouts. Lecturer and group-name fields remain placeholders where the supplied details did not include those values. Student identity details are confined to the private local submission files and are not included in this repository evidence.

`Giga_MiniProject_Submission.zip` is in the user's Downloads folder. The refreshed ZIP has 42 entries, 41 file checksums verified, and no credential, private-key, environment, or database-backup artifacts. SHA-256: `33e8e73c462f0f7c1052c83728e24846766ebcffe0849ca66d29270afad11676`.

The user-provided team details were used only on the private cover. No full live-AI, Full-Agent, customer-production, or full-release claim is made. Issue 17T-67 remains In Progress pending its broader acceptance criteria and applicable review gates.
