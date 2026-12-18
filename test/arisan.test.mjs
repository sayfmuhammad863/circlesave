import { test } from "node:test";
import assert from "node:assert/strict";
import { createCircle, recordPayment, settleRound, recipientOf, potMicroPi, missingPayers } from "../src/arisan.mjs";

const PI = 1_000_000;

test("full rotation: everyone receives the pot exactly once", () => {
  const c = createCircle({ members: ["ana", "budi", "citra"], contributionMicroPi: 5 * PI });
  const received = [];
  while (!c.finished) {
    for (const m of c.members) recordPayment(c, m, `pay-${c.round}-${m}`);
    received.push(settleRound(c).recipient);
  }
  assert.deepEqual(received, ["ana", "budi", "citra"]);
  assert.equal(c.payouts.every((p) => p.amountMicroPi === 15 * PI), true);
});

test("duplicate paymentId is idempotent, double-pay with new id rejected", () => {
  const c = createCircle({ members: ["ana", "budi"], contributionMicroPi: PI });
  recordPayment(c, "ana", "p1");
  assert.equal(recordPayment(c, "ana", "p1").duplicate, true);
  assert.throws(() => recordPayment(c, "ana", "p2"), /already paid/);
});

test("cannot settle before everyone paid; missing payers listed", () => {
  const c = createCircle({ members: ["ana", "budi", "citra"], contributionMicroPi: PI });
  recordPayment(c, "ana", "p1");
  assert.deepEqual(missingPayers(c), ["budi", "citra"]);
  assert.throws(() => settleRound(c), /incomplete/);
  assert.equal(recipientOf(c), "ana");
  assert.equal(potMicroPi(c), 3 * PI);
});

test("validation: members, duplicates, contribution", () => {
  assert.throws(() => createCircle({ members: ["solo"], contributionMicroPi: PI }), /at least 2/);
  assert.throws(() => createCircle({ members: ["a", "a"], contributionMicroPi: PI }), /duplicate/);
  assert.throws(() => createCircle({ members: ["a", "b"], contributionMicroPi: 0 }), /positive/);
  const c = createCircle({ members: ["a", "b"], contributionMicroPi: PI });
  assert.throws(() => recordPayment(c, "mallory", "p1"), /not a member/);
});
