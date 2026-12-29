# Mind Focus v1.31 — Background Timer Sound

Node 24, npm test — 34/34 passed. Simulated Web Audio verifies a single 2-second alternating buffer, native deadline and three scheduled tones in all seven modes, even with no JS callback until after expiration. Tests also cover visibility changes, toggling, interruptions, session changes, suspension, drift, UI mock, data migration, offline assets and simulated GitHub sync.

CHROMIUM_PATH=/usr/bin/chromium npm run test:browser could not launch because the Chromium binary was missing. Physical playback in a minimized browser and with a different tab open requires testing on the target PC using the steps in README.md.
