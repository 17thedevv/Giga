# Giga V1 UI audit

Status: **NOT RUN / browser evidence pending**. This file does not claim visual QA from CSS inspection.

## Execution requirements

Real API-only application with deterministic HTTP fixtures or an approved non-production backend; no production spend. Cover shell, Auth, Chat, Agent, Settings, Skills and Personalization. Viewports: 320×568, 375×812, 390×844, 430×932, 768×1024, 1024×768, 1280×800, 1440×900, 1920×1080; Light/Dark; important flows at 125%, 150%, 200% zoom. Assert document overflow, clipping, overlap and accessible dialog actions; intentional code/diff container scrolling is allowed.

## Evidence records

No visual findings are confirmed yet. For each actual finding record ID, route, viewport, theme, description, P0–P3 severity, root cause, changed files, before/after screenshot paths, regression assertion and verification result. Never create synthetic before/after screenshots.

## Current tooling blocker

Earlier CUA attempt found no Chrome/IAB browser provider and failed to activate the existing Chrome native window. That attempt does not verify any layout. Retry browser availability before final acceptance; keep this gate open if unavailable. Runtime source inspection and unit tests do not satisfy it.
