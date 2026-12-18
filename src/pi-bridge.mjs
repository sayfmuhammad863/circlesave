// Pi SDK bridge for CircleSave.
// Flow per official Pi docs (developers.minepi.com/docs/accept-payment/Payments):
// Pi.init -> Pi.authenticate(["username","payments"]) -> Pi.createPayment with
// onReadyForServerApproval / onReadyForServerCompletion forwarding paymentId+txid
// to OUR backend, which calls the Pi Platform API with the Server API Key.
// A contribution is recorded ONLY after the backend confirms completion —
// never on approval, modal close, or a client-side claim alone.

export function piAvailable(win = globalThis) {
  return typeof win?.Pi?.init === "function" && typeof win?.Pi?.createPayment === "function";
}

export async function initPi(win = globalThis, { sandbox = true } = {}) {
  if (!piAvailable(win)) return { mode: "simulation", reason: "Pi SDK not present (open in Pi Browser)" };
  await win.Pi.init({ version: "2.0", sandbox });
  return { mode: "pi", sandbox };
}

export async function authenticatePi(win = globalThis, onIncompletePaymentFound = () => {}) {
  if (!piAvailable(win)) throw new Error("Pi SDK not present");
  const auth = await win.Pi.authenticate(["username", "payments"], onIncompletePaymentFound);
  return { username: auth?.user?.username ?? null, accessToken: auth?.accessToken ?? null };
}

async function postJson(fetchFn, url, body, accessToken) {
  const res = await fetchFn(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`backend ${url} failed: HTTP ${res.status}`);
  return res;
}

// Pay one round contribution. Resolves { paymentId, txid } only after the
// backend /complete call succeeds; rejects on cancel/error/backend failure,
// in which case the caller must NOT record the payment.
export function payContribution(win, { amountPi, round, accessToken, fetchFn = fetch, backendBase = "" }) {
  if (!piAvailable(win)) return Promise.reject(new Error("Pi SDK not present"));
  if (!(amountPi > 0)) return Promise.reject(new Error("amountPi must be positive"));
  return new Promise((resolve, reject) => {
    let settled = false;
    const fail = (e) => { if (!settled) { settled = true; reject(e); } };
    win.Pi.createPayment(
      { amount: amountPi, memo: `CircleSave round ${round + 1} contribution`, metadata: { round } },
      {
        onReadyForServerApproval: (paymentId) =>
          postJson(fetchFn, `${backendBase}/api/payments/approve`, { paymentId }, accessToken).catch(fail),
        onReadyForServerCompletion: (paymentId, txid) =>
          postJson(fetchFn, `${backendBase}/api/payments/complete`, { paymentId, txid }, accessToken)
            .then(() => { if (!settled) { settled = true; resolve({ paymentId, txid }); } })
            .catch(fail),
        onCancel: (paymentId) => fail(new Error(`payment cancelled: ${paymentId}`)),
        onError: (error) => fail(error instanceof Error ? error : new Error(String(error))),
      },
    );
  });
}

// Forward an incomplete payment (from Pi.authenticate's
// onIncompletePaymentFound) to our backend, which re-reads it from Pi
// servers and completes or cancels it. Without this the user stays locked
// out of new payments. Resolves the backend action; never records locally.
export async function resolveIncompletePayment(payment, { accessToken, fetchFn = fetch, backendBase = "" } = {}) {
  const paymentId = payment?.identifier;
  if (!paymentId) throw new Error("incomplete payment has no identifier");
  const res = await postJson(fetchFn, `${backendBase}/api/payments/incomplete`, { paymentId }, accessToken);
  return res.json().catch(() => ({}));
}
