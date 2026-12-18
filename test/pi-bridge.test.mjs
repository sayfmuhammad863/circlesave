import { test } from "node:test";
import assert from "node:assert/strict";
import { piAvailable, initPi, payContribution } from "../src/pi-bridge.mjs";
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
