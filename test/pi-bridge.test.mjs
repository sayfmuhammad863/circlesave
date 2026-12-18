import { test } from "node:test";
import assert from "node:assert/strict";
import { piAvailable, initPi, payContribution, resolveIncompletePayment } from "../src/pi-bridge.mjs";
import { makeHandler } from "../server/pi-backend.mjs";

const okFetch = (calls) => async (url, opts) => {
  calls.push({ url, opts });
  return { ok: true, status: 200, json: async () => ({ amount: 5, status: "completed" }) };
};

function fakePi({ cancel = false } = {}) {
  return {
    init: async () => {},
    authenticate: async () => ({ user: { username: "bos" }, accessToken: "tok" }),
    createPayment: (data, cb) => {
      if (cancel) return cb.onCancel("pay1");
      cb.onReadyForServerApproval("pay1");
      cb.onReadyForServerCompletion("pay1", "tx1");
    },
  };
}

test("no SDK -> simulation mode, payment rejected", async () => {
  assert.equal(piAvailable({}), false);
  assert.equal((await initPi({})).mode, "simulation");
  await assert.rejects(payContribution({}, { amountPi: 5, round: 0 }), /not present/);
});

test("payment resolves only after backend approve+complete", async () => {
  const calls = [];
  const r = await payContribution({ Pi: fakePi() },
    { amountPi: 5, round: 0, accessToken: "tok", fetchFn: okFetch(calls) });
  assert.deepEqual(r, { paymentId: "pay1", txid: "tx1" });
  assert.deepEqual(calls.map((c) => c.url),
    ["/api/payments/approve", "/api/payments/complete"]);
});

test("cancel rejects and never calls backend complete", async () => {
  const calls = [];
  await assert.rejects(
    payContribution({ Pi: fakePi({ cancel: true }) },
      { amountPi: 5, round: 0, fetchFn: okFetch(calls) }), /cancelled/);
  assert.equal(calls.length, 0);
});

test("backend failure on complete rejects (not recorded)", async () => {
  const fetchFn = async (url) => url.endsWith("approve")
    ? { ok: true, status: 200, json: async () => ({}) }
    : { ok: false, status: 502, json: async () => ({}) };
  await assert.rejects(
    payContribution({ Pi: fakePi() }, { amountPi: 5, round: 0, fetchFn }), /HTTP 502/);
});

async function runHandler(handler, url, body) {
  const req = { method: "POST", url, [Symbol.asyncIterator]: async function* () {
    yield Buffer.from(JSON.stringify(body)); } };
  let code, payload;
  const res = { writeHead: (c) => { code = c; }, end: (s) => { payload = JSON.parse(s); } };
  await handler(req, res);
  return { code, payload };
}

test("backend approve verifies amount, complete forwards txid with Key auth", async () => {
  const calls = [];
  const handler = makeHandler({ apiKey: "secret-key", fetchFn: okFetch(calls) });
  const a = await runHandler(handler, "/api/payments/approve", { paymentId: "pay1" });
  assert.equal(a.code, 200);
  const c = await runHandler(handler, "/api/payments/complete", { paymentId: "pay1", txid: "tx1" });
  assert.equal(c.code, 200);
  assert.equal(calls.at(-1).url, "https://api.minepi.com/v2/payments/pay1/complete");
  assert.equal(calls.at(-1).opts.headers.Authorization, "Key secret-key");
  assert.deepEqual(JSON.parse(calls.at(-1).opts.body), { txid: "tx1" });
});

test("backend rejects wrong amount and missing api key", async () => {
  const wrong = makeHandler({ apiKey: "k", fetchFn: async () =>
    ({ ok: true, status: 200, json: async () => ({ amount: 999 }) }) });
  assert.equal((await runHandler(wrong, "/api/payments/approve", { paymentId: "p" })).code, 422);
  const noKey = makeHandler({ apiKey: undefined, fetchFn: okFetch([]) });
  assert.equal((await runHandler(noKey, "/api/payments/approve", { paymentId: "p" })).code, 503);
});

test("static allowlist serves privacy/terms, blocks server files", async () => {
  const handler = makeHandler({ apiKey: undefined });
  const get = async (url) => { let code, body; const res={writeHead:(c)=>{code=c},end:(b)=>{body=b}};
    await handler({method:"GET",url},res); return {code,body:String(body)}; };
  const priv = await get("/privacy.html"); assert.equal(priv.code,200); assert.match(priv.body,/never request your Pi passphrase/);
  const terms = await get("/terms.html"); assert.equal(terms.code,200); assert.match(terms.body,/exactly once/);
  assert.equal((await get("/server/pi-backend.mjs")).code,404);
  assert.equal((await get("/.env")).code,404);
});

test("incomplete payment: verified tx completed, unverified cancelled, closed untouched", async () => {
  const mk = (payment) => {
    const calls = [];
    const fetchFn = async (url, opts) => { calls.push({ url, opts });
      return { ok: true, status: 200, json: async () => payment }; };
    return { calls, handler: makeHandler({ apiKey: "k", fetchFn }) };
  };
  let { calls, handler } = mk({ amount: 5, status: { developer_completed: false },
    transaction: { txid: "tx9", verified: true } });
  let r = await runHandler(handler, "/api/payments/incomplete", { paymentId: "pay9" });
  assert.equal(r.payload.action, "completed");
  assert.equal(calls.at(-1).url, "https://api.minepi.com/v2/payments/pay9/complete");
  assert.deepEqual(JSON.parse(calls.at(-1).opts.body), { txid: "tx9" });

  ({ calls, handler } = mk({ amount: 5, status: {}, transaction: null }));
  r = await runHandler(handler, "/api/payments/incomplete", { paymentId: "pay9" });
  assert.equal(r.payload.action, "cancelled");
  assert.equal(calls.at(-1).url, "https://api.minepi.com/v2/payments/pay9/cancel");

  ({ calls, handler } = mk({ amount: 999, status: {}, transaction: { txid: "tx9", verified: true } }));
  r = await runHandler(handler, "/api/payments/incomplete", { paymentId: "pay9" });
  assert.equal(r.payload.action, "cancelled"); // wrong amount never completed

  ({ calls, handler } = mk({ amount: 5, status: { developer_completed: true }, transaction: { txid: "tx9", verified: true } }));
  r = await runHandler(handler, "/api/payments/incomplete", { paymentId: "pay9" });
  assert.equal(r.payload.action, "already-closed");
  assert.equal(calls.length, 1); // lookup only, no mutation

  const bad = makeHandler({ apiKey: "k", fetchFn: okFetch([]) });
  assert.equal((await runHandler(bad, "/api/payments/incomplete", { paymentId: "../etc" })).code, 400);
});

test("bridge forwards incomplete payment id to backend", async () => {
  const calls = [];
  const fetchFn = async (url, opts) => { calls.push({ url, opts });
    return { ok: true, status: 200, json: async () => ({ action: "cancelled" }) }; };
  const r = await resolveIncompletePayment({ identifier: "pay9" }, { fetchFn });
  assert.equal(r.action, "cancelled");
  assert.equal(calls[0].url, "/api/payments/incomplete");
  await assert.rejects(resolveIncompletePayment({}, { fetchFn }), /no identifier/);
});

test("CORS: Pages origin allowed on preflight+responses, others rejected", async () => {
  const handler = makeHandler({ apiKey: "k", fetchFn: okFetch([]) });
  const call = async (method, url, headers = {}) => {
    let code, hdrs, body;
    const res = { writeHead: (c, h) => { code = c; hdrs = h ?? {}; }, end: (b) => { body = b; } };
    await handler({ method, url, headers, [Symbol.asyncIterator]: async function* () {} }, res);
    return { code, hdrs, body: String(body ?? "") };
  };
  const good = await call("OPTIONS", "/api/payments/approve", { origin: "https://sayfmuhammad863.github.io" });
  assert.equal(good.code, 204);
  assert.equal(good.hdrs["Access-Control-Allow-Origin"], "https://sayfmuhammad863.github.io");
  assert.match(good.hdrs["Access-Control-Allow-Headers"], /Authorization/);
  const evil = await call("OPTIONS", "/api/payments/approve", { origin: "https://evil.example" });
  assert.equal(evil.code, 403);
  assert.equal(evil.hdrs["Access-Control-Allow-Origin"], undefined);
  const health = await call("GET", "/health", { origin: "https://sayfmuhammad863.github.io" });
  assert.equal(health.hdrs["Access-Control-Allow-Origin"], "https://sayfmuhammad863.github.io");
  const cfg = await call("GET", "/src/config.mjs");
  assert.equal(cfg.code, 200); assert.match(cfg.body, /BACKEND_BASE/);
});
