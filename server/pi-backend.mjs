// CircleSave backend skeleton (Node >=18, no dependencies).
// Holds the Pi Server API Key (env PI_SERVER_API_KEY, from the Developer
// Console after Bos registers the app) and performs the server-side
// approve/complete handshake against the Pi Platform API:
//   POST https://api.minepi.com/v2/payments/{paymentId}/approve
//   POST https://api.minepi.com/v2/payments/{paymentId}/complete { txid }
// with header `Authorization: Key <key>`. The key never reaches the client.
// Run: PI_SERVER_API_KEY=... node server/pi-backend.mjs   (PORT env, default 8787)

import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const PI_API_BASE = "https://api.minepi.com/v2";
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
// Single-process hosting: only these public files are ever served.
// Anything else (server/, test/, .env, ...) is unreachable by design.
const STATIC = new Map([
  ["/", ["index.html", "text/html; charset=utf-8"]],
  ["/index.html", ["index.html", "text/html; charset=utf-8"]],
  ["/src/arisan.mjs", ["src/arisan.mjs", "text/javascript; charset=utf-8"]],
  ["/src/pi-bridge.mjs", ["src/pi-bridge.mjs", "text/javascript; charset=utf-8"]],
  ["/src/config.mjs", ["src/config.mjs", "text/javascript; charset=utf-8"]],
  ["/assets/logo-1024.png", ["assets/logo-1024.png", "image/png"]],
  ["/assets/preview-1600x900.png", ["assets/preview-1600x900.png", "image/png"]],
  ["/privacy.html", ["privacy.html", "text/html; charset=utf-8"]],
  ["/terms.html", ["terms.html", "text/html; charset=utf-8"]],
]);
const EXPECTED_AMOUNT_PI = 5; // one round contribution; reject anything else

export async function piPlatformPost(path, body, { apiKey, fetchFn = fetch }) {
  const res = await fetchFn(`${PI_API_BASE}${path}`, {
    method: "POST",
    headers: { Authorization: `Key ${apiKey}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`Pi Platform API ${path} failed: HTTP ${res.status}`);
  return res.json().catch(() => ({}));
}

const DEFAULT_ALLOWED_ORIGIN = "https://sayfmuhammad863.github.io";
export function makeHandler({ apiKey, fetchFn = fetch, expectedAmountPi = EXPECTED_AMOUNT_PI,
  allowedOrigin = process.env.ALLOWED_ORIGIN ?? DEFAULT_ALLOWED_ORIGIN }) {
  return async (req, res) => {
    // CORS: the static GitHub Pages frontend calls this backend cross-origin.
    // Only the exact configured origin is allowed; no credentials are used
    // (the Pi access token travels in the Authorization header).
    const cors = req.headers?.origin === allowedOrigin
      ? { "Access-Control-Allow-Origin": allowedOrigin, "Vary": "Origin" } : {};
    const send = (code, obj) => {
      res.writeHead(code, { "Content-Type": "application/json", ...cors });
      res.end(JSON.stringify(obj));
    };
    const path = (req.url ?? "/").split("?")[0];
    if (req.method === "OPTIONS" && path.startsWith("/api/")) {
      if (!cors["Access-Control-Allow-Origin"]) return send(403, { error: "origin not allowed" });
      res.writeHead(204, { ...cors,
        "Access-Control-Allow-Methods": "POST",
        "Access-Control-Allow-Headers": "Content-Type, Authorization",
        "Access-Control-Max-Age": "86400" });
      return res.end();
    }
    if (req.method === "GET" && (path === "/health" || path === "/api/health"))
      return send(200, { ok: true, app: "circlesave", piKeyConfigured: Boolean(apiKey) });
    if (req.method === "GET" && STATIC.has(path)) {
      const [file, type] = STATIC.get(path);
      try {
        const data = await readFile(join(ROOT, file));
        res.writeHead(200, { "Content-Type": type, "Cache-Control": "no-cache" });
        return res.end(data);
      } catch { return send(404, { error: "not found" }); }
    }
    if (req.method === "GET") return send(404, { error: "not found" });
    if (!apiKey) return send(503, { error: "PI_SERVER_API_KEY not configured" });
    let body = {};
    try {
      const chunks = []; let size = 0;
      for await (const c of req) { size += c.length; if (size > 16384) return send(413, { error: "body too large" }); chunks.push(c); }
      body = JSON.parse(Buffer.concat(chunks).toString() || "{}");
    } catch { return send(400, { error: "invalid JSON" }); }
    const { paymentId, txid } = body;
    if (req.method !== "POST" || typeof paymentId !== "string" || !/^[A-Za-z0-9_-]{1,128}$/.test(paymentId))
      return send(400, { error: "valid paymentId required" });
    try {
      if (path === "/api/payments/approve") {
        // Verify the payment matches our contribution before approving.
        const get = await fetchFn(`${PI_API_BASE}/payments/${paymentId}`, {
          headers: { Authorization: `Key ${apiKey}` },
        });
        if (!get.ok) return send(502, { error: `payment lookup HTTP ${get.status}` });
        const payment = await get.json();
        if (Number(payment?.amount) !== expectedAmountPi)
          return send(422, { error: `amount mismatch: ${payment?.amount} != ${expectedAmountPi}` });
        await piPlatformPost(`/payments/${paymentId}/approve`, null, { apiKey, fetchFn });
        return send(200, { approved: paymentId });
      }
      if (path === "/api/payments/incomplete") {
        // Recovery for onIncompletePaymentFound (official Pi SDK docs): the
        // client DTO is never trusted; re-read the payment from Pi servers.
        const get = await fetchFn(`${PI_API_BASE}/payments/${paymentId}`, {
          headers: { Authorization: `Key ${apiKey}` },
        });
        if (!get.ok) return send(502, { error: `payment lookup HTTP ${get.status}` });
        const payment = await get.json();
        const st = payment?.status ?? {};
        if (st.developer_completed || st.cancelled || st.user_cancelled)
          return send(200, { resolved: paymentId, action: "already-closed" });
        const onchainTxid = payment?.transaction?.txid;
        if (onchainTxid && payment?.transaction?.verified && Number(payment?.amount) === expectedAmountPi) {
          await piPlatformPost(`/payments/${paymentId}/complete`, { txid: onchainTxid }, { apiKey, fetchFn });
          return send(200, { resolved: paymentId, action: "completed", txid: onchainTxid });
        }
        // No verified on-chain transaction (or wrong amount): cancel so the
        // user is not locked out of future payments. Never record a contribution.
        await piPlatformPost(`/payments/${paymentId}/cancel`, null, { apiKey, fetchFn });
        return send(200, { resolved: paymentId, action: "cancelled" });
      }
      if (path === "/api/payments/complete") {
        if (!txid) return send(400, { error: "txid required" });
        const dto = await piPlatformPost(`/payments/${paymentId}/complete`, { txid }, { apiKey, fetchFn });
        // Only now may the client record the contribution.
        return send(200, { completed: paymentId, txid, status: dto?.status ?? null });
      }
      return send(404, { error: "not found" });
    } catch (e) {
      return send(502, { error: String(e?.message ?? e) });
    }
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const port = Number(process.env.PORT ?? 8787);
  createServer(makeHandler({ apiKey: process.env.PI_SERVER_API_KEY }))
    .listen(port, () => console.log(`CircleSave Pi backend on :${port}`));
}
