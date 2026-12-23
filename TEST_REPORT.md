# MindFocus v1.2 — Test report

- Node 22.16.0: `npm test` — 30/30 passed (core, static PWA, simulated DOM UI).
- Regression: legacy migration, encrypted sync with mocked GitHub, session checks, timer expiry, Between, history, block reflections.
- New coverage: schema 2 migration, daily progress and completion, retrospective achievement reflection and export; UI mock for horizon selection, Shutdown, History editing; three scheduled audio tones, no extra sequence on manual stop.
- Chromium real browser attempt: local navigation rejected by environment (`ERR_BLOCKED_BY_ADMINISTRATOR`). No real browser end-to-end pass claimed. Actual audio, visual layout on iPhone, service worker update and live private GitHub sync must be verified by user before relying on v1.2.
- Browser test script included for independent execution (requires Playwright and local static server).
