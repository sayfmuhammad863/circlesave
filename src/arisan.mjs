// CircleSave core logic — rotating group savings (arisan) for Pi Network.
// Pure logic, no network: Pi auth/payments plug in at the edges (see README).
// Amounts are integer micro-Pi to avoid float rounding.

export function createCircle({ members, contributionMicroPi }) {
  if (!Array.isArray(members) || members.length < 2) throw new Error("need at least 2 members");
  if (new Set(members).size !== members.length) throw new Error("duplicate member");
  if (!Number.isSafeInteger(contributionMicroPi) || contributionMicroPi <= 0)
    throw new Error("contribution must be a positive integer (micro-Pi)");
  return {
    members: [...members],
    contributionMicroPi,
    round: 0, // 0-based; recipient = members[round]
    paid: new Set(), // members who paid this round
    payouts: [], // { round, recipient, amountMicroPi }
    finished: false,
  };
}

export function recipientOf(circle) {
  return circle.finished ? null : circle.members[circle.round];
}

export function potMicroPi(circle) {
  return circle.contributionMicroPi * circle.members.length;
}

// Record a verified Pi payment from `member` for the current round.
// paymentId makes retries idempotent: the same payment never counts twice.
export function recordPayment(circle, member, paymentId) {
  if (circle.finished) throw new Error("circle finished");
  if (!circle.members.includes(member)) throw new Error("not a member");
  if (!paymentId) throw new Error("paymentId required");
  circle.seenPayments ??= new Set();
  if (circle.seenPayments.has(paymentId)) return { duplicate: true, complete: false };
  if (circle.paid.has(member)) throw new Error("already paid this round");
  circle.seenPayments.add(paymentId);
  circle.paid.add(member);
  return { duplicate: false, complete: circle.paid.size === circle.members.length };
}

// When everyone paid, pay the pot to this round's recipient and advance.
export function settleRound(circle) {
  if (circle.finished) throw new Error("circle finished");
  if (circle.paid.size !== circle.members.length)
    throw new Error(`round incomplete: ${circle.paid.size}/${circle.members.length} paid`);
  const payout = {
    round: circle.round,
    recipient: recipientOf(circle),
    amountMicroPi: potMicroPi(circle),
  };
  circle.payouts.push(payout);
  circle.paid = new Set();
  circle.round += 1;
  if (circle.round >= circle.members.length) circle.finished = true;
  return payout;
}

export function missingPayers(circle) {
  return circle.members.filter((m) => !circle.paid.has(m));
}
