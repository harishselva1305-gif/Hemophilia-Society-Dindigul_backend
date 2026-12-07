import { describe, expect, it } from "vitest";
import { donationCreateSchema, memberCreateSchema, settingsSchema, upiReferenceSchema } from "./schemas";

const validMember = {
  fullName: "Asha Raman",
  email: "asha@example.com",
  mobile: "9876543210",
  address: "Dindigul, Tamil Nadu",
  membershipTypeId: "type_1",
  consent: true,
};

describe("membership registration", () => {
  it("requires consent", () => {
    const parsed = memberCreateSchema.safeParse({
      body: { ...validMember, consent: false },
      query: {},
      params: {},
    });
    expect(parsed.success).toBe(false);
  });

  it("accepts a complete registration", () => {
    const parsed = memberCreateSchema.safeParse({ body: validMember, query: {}, params: {} });
    expect(parsed.success).toBe(true);
  });
});

describe("donations", () => {
  it("stores money as integer paise and rejects a fractional paise value", () => {
    const parsed = donationCreateSchema.safeParse({
      body: {
        amountPaise: 100.5,
        donorName: "Ravi",
        email: "ravi@example.com",
        mobile: "9876543210",
        isAnonymous: false,
        paymentMethod: "STATIC_UPI",
      },
      query: {},
      params: {},
    });
    expect(parsed.success).toBe(false);
  });

  it("allows an unknown initial amount only for static UPI donations", () => {
    const donation = {
      amountPaise: 0,
      donorName: "Ravi",
      email: "ravi@example.com",
      mobile: "9876543210",
      isAnonymous: false,
      paymentMethod: "STATIC_UPI",
    };
    const staticUpi = donationCreateSchema.safeParse({ body: donation, query: {}, params: {} });
    const razorpay = donationCreateSchema.safeParse({
      body: { ...donation, paymentMethod: "RAZORPAY" },
      query: {},
      params: {},
    });

    expect(staticUpi.success).toBe(true);
    expect(razorpay.success).toBe(false);
  });

  it("accepts a positive paid amount with a UPI transaction reference", () => {
    const parsed = upiReferenceSchema.safeParse({
      body: {
        accessToken: "a".repeat(24),
        upiTransactionRef: "UPI12345",
        amountPaise: 37500,
      },
      query: {},
      params: { id: "donation_1" },
    });

    expect(parsed.success).toBe(true);
  });

  it("rejects payment secrets in the public donation payload", () => {
    const parsed = donationCreateSchema.safeParse({
      body: {
        amountPaise: 10000,
        donorName: "Ravi",
        email: "ravi@example.com",
        mobile: "9876543210",
        isAnonymous: false,
        paymentMethod: "RAZORPAY",
        status: "SUCCESS",
      },
      query: {},
      params: {},
    });
    expect(parsed.success).toBe(false);
  });
});

describe("admin settings", () => {
  it("does not accept gateway secrets", () => {
    const parsed = settingsSchema.safeParse({
      body: {
        orgNameEn: "Hemophilia Society Dindigul",
        orgNameTa: "ஹீமோபிலியா சங்கம் திண்டுக்கல்",
        taglineEn: "Together for a Better Life",
        taglineTa: "சிறந்த வாழ்க்கைக்காக ஒன்றிணைவோம்",
        phone: "",
        email: "",
        addressEn: "Dindigul",
        addressTa: "திண்டுக்கல்",
        mapEmbedUrl: "",
        upiId: "",
        staticQrImageUrl: "",
        facebookUrl: "",
        instagramUrl: "",
        youtubeUrl: "",
        twitterUrl: "",
        razorpayKeySecret: "secret",
      },
      query: {},
      params: {},
    });
    expect(parsed.success).toBe(false);
  });
});
