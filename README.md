# CircleSave — Group Savings on Pi

Rotating group savings (arisan / ROSCA) built for the Pi Next Hackathon
(pool 200,000 USDT, deadline 6 Jan 2027 14:59 WIB; official: minepi.com/pi-next).

## Status
- Core logic + browser demo + Pi SDK bridge + backend skeleton done offline
  (18 Dec 2026), 10/10 tests. No Pi account created by Jenny — the entrant
  is Bos with his own verified Pi account.
- `src/pi-bridge.mjs`: Pi.init/authenticate/createPayment per official docs
  (developers.minepi.com/docs/accept-payment/Payments); contribution is
  recorded only after backend-confirmed completion. Outside Pi Browser the
  demo stays labelled simulation.
- `server/pi-backend.mjs`: dependency-free approve/complete handshake to
  api.minepi.com/v2 with `Authorization: Key $PI_SERVER_API_KEY`, amount
  verified (5 Pi) before approval. Key comes from the Developer Console.
- Next: Bos registers the app in the Pi Developer Console (Pi Browser) and
  provides the Server API Key via secure route, then host frontend+backend,
  switch sandbox off for mainnet listing, record <=3 min demo video, submit.

## Run
- Tests: `node --test 'test/*.test.mjs'`
- Backend: `PI_SERVER_API_KEY=... node server/pi-backend.mjs`
- Hosting (single process, verified 18 Dec 2026): `npm start` serves the
  frontend (`/`, `/src/*.mjs`, `/assets/*.png` allowlist only), `GET /health`,
  and the payment API on `$PORT` (default 8787). Non-allowlisted paths 404;
  payment endpoints 503 until `PI_SERVER_API_KEY` is set (see `.env.example`).

## Pi SDK integration checklist (after Developer Console registration)
1. Add `https://sdk.minepi.com/pi-sdk.js`, `Pi.init({ version: "2.0" })`
   (sandbox: true while testing).
2. `Pi.authenticate(["username", "payments"], onIncompletePaymentFound)`.
3. Replace the simulated pay button with `Pi.createPayment({ amount: 5,
   memo: "CircleSave round contribution", metadata: { round } }, callbacks)`
   and only call `recordPayment(circle, user, paymentId)` after server-side
   approval/completion via the Pi Platform API (app API key stays server-side,
   never in the client).
4. Payout to the round recipient = app-to-user payment from the app wallet.
5. Listing needs: English name/description, logo, preview images, PiNet
   integration, privacy policy (draft below), Mainnet Listing Guidelines.

## Privacy policy (draft)
CircleSave stores only your Pi username, circle membership, and payment
IDs needed to run your savings circle. No seed phrase or private key is ever
requested. Data is not sold. Contact the developer to delete your data.

## Honest limits
- Demo payments are simulated; no real Pi moves until the SDK + backend are
  wired and the app passes Pi listing review.
- Community Engagement awards need real user traction — never fabricated.
