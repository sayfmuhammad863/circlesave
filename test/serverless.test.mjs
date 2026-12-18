import { test } from "node:test";
import assert from "node:assert/strict";
import health from "../api/health.mjs";
import approve from "../api/payments/approve.mjs";
import complete from "../api/payments/complete.mjs";
import incomplete from "../api/payments/incomplete.mjs";

async function call(handler, method, url, body) {
  const req = { method, url, headers: {}, [Symbol.asyncIterator]: async function* () {
    if (body) yield Buffer.from(JSON.stringify(body)); } };
  let code, payload;
  const res = { writeHead: (c) => { code = c; },
    end: (s) => { payload = s ? JSON.parse(s) : null; } };
  await handler(req, res);
  return { code, payload };
}

test("serverless entries: health ok, payments 503 honestly without env key", async () => {
  delete process.env.PI_SERVER_API_KEY;
  const h = await call(health, "GET", "/api/health");
  assert.equal(h.code, 200);
  assert.equal(h.payload.app, "circlesave");
  assert.equal(h.payload.piKeyConfigured, false);
  for (const [fn, path] of [[approve, "/api/payments/approve"],
      [complete, "/api/payments/complete"], [incomplete, "/api/payments/incomplete"]]) {
    const r = await call(fn, "POST", path, { paymentId: "pay1", txid: "tx1" });
    assert.equal(r.code, 503, path);
  }
});
