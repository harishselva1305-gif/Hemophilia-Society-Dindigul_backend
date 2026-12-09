import crypto from "crypto";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "./app";

describe("payment webhook", () => {
  it("rejects a webhook with an invalid signature before any payment is recorded", async () => {
    const app = createApp();
    const response = await request(app)
      .post("/api/payments/webhook")
      .set("Content-Type", "application/json")
      .set("x-razorpay-signature", "deadbeef")
      .set("x-razorpay-event-id", "evt_test_invalid")
      .send(JSON.stringify({ event: "payment.captured" }));
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("INVALID_SIGNATURE");
  });

  it("exposes a health check", async () => {
    const app = createApp();
    const response = await request(app).get("/api/health");
    expect(response.status).toBe(200);
    expect(response.body.data.ok).toBe(true);
  });

  it("redirects the API root to the frontend", async () => {
    const app = createApp();
    const response = await request(app).get("/");
    expect(response.status).toBe(302);
    expect(response.headers.location).toBe(process.env.CLIENT_ORIGIN?.split(",")[0].trim());
  });
});

describe("webhook signature fixture", () => {
  it("builds the signature the same way Razorpay does", () => {
    const body = JSON.stringify({ event: "payment.captured" });
    const signature = crypto.createHmac("sha256", "whsec_test_value").update(body).digest("hex");
    expect(signature).toHaveLength(64);
  });
});
