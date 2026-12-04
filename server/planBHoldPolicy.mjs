// PLAN B: pure decision policy. No DB writes or payment-provider calls here.
// Caller must run transitions under AMICA's shared transaction lock, persist decisions and handle refunds idempotently.
// Store checkout IDs in a provider namespace, disjoint from direct AMICA Stripe IDs.
export function planBSumUpPaymentRef(checkoutId) {
  return typeof checkoutId === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(checkoutId)
    ? "sumup:" + checkoutId.toLowerCase()
    : null;
}

export function holdDeadline(nowMs, checkoutExpiresMs, bookingStartsMs) {
  if (![nowMs,checkoutExpiresMs,bookingStartsMs].every(Number.isSafeInteger)) throw new Error("Invalid timestamps");
  if (checkoutExpiresMs <= nowMs || checkoutExpiresMs >= bookingStartsMs) throw new Error("Checkout must expire before the booking starts");
  return checkoutExpiresMs;
}

export function decideHold(hold, event, nowMs) {
  if (!Number.isSafeInteger(nowMs) || !Number.isSafeInteger(hold.expiresAt)) throw new Error("Invalid timestamps");
  if (!["held","confirmed","released","expired"].includes(hold.state)) throw new Error("Invalid hold state");
  if (!["expire","release","paid"].includes(event.type)) throw new Error("Invalid event");
  if (event.type === "paid") {
    if (!hold.paymentRef || event.paymentRef !== hold.paymentRef || !Number.isSafeInteger(hold.expectedAmount) || hold.expectedAmount <= 0 || event.amount !== hold.expectedAmount || event.currency !== "gbp") return {action:"reject_payment",state:hold.state};
    if (hold.state === "confirmed") return {action:"noop",state:"confirmed"};
    if (hold.state !== "held" || nowMs >= hold.expiresAt) return {action:"refund_required",state:hold.state === "held" ? "expired" : hold.state};
    return {action:"confirm",state:"confirmed"};
  }
  if (hold.state !== "held") return {action:"noop",state:hold.state};
  if (event.type === "expire" && nowMs < hold.expiresAt) return {action:"noop",state:"held"};
  if (event.type === "release" && event.checkoutTerminal !== true) return {action:"keep_held",state:"held"};
  return {action:"release",state:event.type === "expire" ? "expired" : "released"};
}
