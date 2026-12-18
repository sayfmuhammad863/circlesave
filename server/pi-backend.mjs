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

export function makeHandler({ apiKey, fetchFn = fetch, expectedAmountPi = EXPECTED_AMOUNT_PI }) {
  return async (req, res) => {
    const send = (code, obj) => {
      res.writeHead(code, { "Content-Type": "application/json" });
      res.end(JSON.stringify(obj));
    };
    const path = (req.url ?? "/").split("?")[0];
    if (req.method === "GET" && path === "/health")
      return send(200, { ok: true, app: "arisan-circle", piKeyConfigured: Boolean(apiKey) });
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
      const chunks = [];
      for await (const c of req) chunks.push(c);
      body = JSON.parse(Buffer.concat(chunks).toString() || "{}");
    } catch { return send(400, { error: "invalid JSON" }); }
    const { paymentId, txid } = body;
    if (req.method !== "POST" || !paymentId) return send(400, { error: "paymentId required" });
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
