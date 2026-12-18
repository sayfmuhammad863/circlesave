// CircleSave frontend config.
// BACKEND_BASE: origin of the deployed payment backend (server/pi-backend.mjs),
// e.g. "https://circlesave-backend.example.com" — no trailing slash.
// Empty string = same origin (single-process hosting). The GitHub Pages
// frontend is static, so real Pi payments need this set to the backend
// origin once it is deployed; until then payments stay simulated/sandbox
// and nothing is recorded without backend-confirmed completion.
export const BACKEND_BASE = "https://circlesave-backend.wondrashorts.workers.dev";

// PI_SANDBOX: true while the app is on Pi Staging (Testnet). Flip to false
// ONLY together with a deployed BACKEND_BASE (https) and the production app
// in Pi Developer Console — test/config.test.mjs enforces that pairing so
// production can never go live pointing at no backend.
export const PI_SANDBOX = true;
