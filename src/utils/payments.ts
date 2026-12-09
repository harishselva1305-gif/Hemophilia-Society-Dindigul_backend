import crypto from "crypto";
import type { DonationStatus } from "../generated/prisma/client";

export function verifyPaymentSignature(
  orderId: string,
  paymentId: string,
  signature: string,
  secret: string,
) {
  const expected = crypto.createHmac("sha256", secret).update(`${orderId}|${paymentId}`).digest("hex");
  return safeEqual(expected, signature);
}

export function verifyWebhookSignature(rawBody: Buffer, signature: string, secret: string) {
  const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  return safeEqual(expected, signature);
}

function safeEqual(expected: string, received: string) {
  const a = Buffer.from(expected);
  const b = Buffer.from(received);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export type PaymentEvent = "capture" | "fail" | "refund" | "verify" | "reject_manual";

export function transitionDonationStatus(current: DonationStatus, event: PaymentEvent): DonationStatus {
  if (current === "REFUNDED") return "REFUNDED";
  if (current === "SUCCESS" && event !== "refund") return "SUCCESS";
  if (event === "capture" || event === "verify") return "SUCCESS";
  if (event === "fail" || event === "reject_manual") return "FAILED";
  if (event === "refund") return current === "SUCCESS" ? "REFUNDED" : current;
  return current;
}

export function canManuallyVerify(current: DonationStatus) {
  return current === "PENDING_VERIFICATION";
}

export function buildUpiIntent(input: { upiId: string; payeeName: string; amountPaise: number; note: string }) {
  const params = new URLSearchParams({
    pa: input.upiId,
    pn: input.payeeName,
    cu: "INR",
    tn: input.note,
  });
  if (input.amountPaise > 0) params.set("am", (input.amountPaise / 100).toFixed(2));
  return `upi://pay?${params.toString()}`;
}
