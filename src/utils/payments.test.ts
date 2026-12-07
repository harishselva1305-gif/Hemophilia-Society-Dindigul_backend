import crypto from "crypto";
import { describe, expect, it } from "vitest";
import { buildUpiIntent, transitionDonationStatus, verifyPaymentSignature, verifyWebhookSignature } from "./payments";

describe("payment signatures", () => {
  const secret = "test_secret_value";

  it("accepts a matching Razorpay payment signature", () => {
    const orderId = "order_123";
    const paymentId = "pay_123";
    const signature = crypto.createHmac("sha256", secret).update(`${orderId}|${paymentId}`).digest("hex");
    expect(verifyPaymentSignature(orderId, paymentId, signature, secret)).toBe(true);
  });

  it("rejects a tampered payment signature", () => {
    expect(verifyPaymentSignature("order_123", "pay_123", "ab".repeat(32), secret)).toBe(false);
  });

  it("rejects a webhook signature of a different length", () => {
    const raw = Buffer.from("{\"event\":\"payment.captured\"}");
    expect(verifyWebhookSignature(raw, "short", secret)).toBe(false);
  });

  it("accepts a matching webhook signature", () => {
    const raw = Buffer.from("{\"event\":\"payment.captured\"}");
    const signature = crypto.createHmac("sha256", secret).update(raw).digest("hex");
    expect(verifyWebhookSignature(raw, signature, secret)).toBe(true);
  });
});

describe("donation status transitions", () => {
  it("does not let a failed event overwrite a successful payment", () => {
    expect(transitionDonationStatus("SUCCESS", "fail")).toBe("SUCCESS");
  });

  describe("UPI intents", () => {
    it("leaves the amount open for donors to choose in their UPI app", () => {
      const intent = new URL(buildUpiIntent({
        upiId: "donations@example",
        payeeName: "HSD",
        amountPaise: 0,
        note: "D-TEST-1",
      }));

      expect(intent.searchParams.has("am")).toBe(false);
      expect(intent.searchParams.get("tn")).toBe("D-TEST-1");
    });

    it("keeps a provided amount in fixed-amount UPI intents", () => {
      const intent = new URL(buildUpiIntent({
        upiId: "donations@example",
        payeeName: "HSD",
        amountPaise: 37500,
        note: "D-TEST-1",
      }));

      expect(intent.searchParams.get("am")).toBe("375.00");
    });
  });

  it("marks a manual review as successful only through verification", () => {
    expect(transitionDonationStatus("PENDING_VERIFICATION", "verify")).toBe("SUCCESS");
    expect(transitionDonationStatus("PENDING_VERIFICATION", "reject_manual")).toBe("FAILED");
  });

  it("refunds only a successful donation", () => {
    expect(transitionDonationStatus("SUCCESS", "refund")).toBe("REFUNDED");
    expect(transitionDonationStatus("PENDING", "refund")).toBe("PENDING");
    expect(transitionDonationStatus("REFUNDED", "capture")).toBe("REFUNDED");
  });
});
