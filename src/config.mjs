// CircleSave frontend config.
// BACKEND_BASE: origin of the deployed payment backend (server/pi-backend.mjs),
// e.g. "https://circlesave-backend.example.com" — no trailing slash.
// Empty string = same origin (single-process hosting). The GitHub Pages
// frontend is static, so real Pi payments need this set to the backend
// origin once it is deployed; until then payments stay simulated/sandbox
// and nothing is recorded without backend-confirmed completion.
export const BACKEND_BASE = "";
