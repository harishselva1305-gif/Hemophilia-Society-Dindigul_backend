"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.verifyPaymentSignature = verifyPaymentSignature;
exports.verifyWebhookSignature = verifyWebhookSignature;
exports.transitionDonationStatus = transitionDonationStatus;
exports.canManuallyVerify = canManuallyVerify;
exports.buildUpiIntent = buildUpiIntent;
const crypto_1 = __importDefault(require("crypto"));
function verifyPaymentSignature(orderId, paymentId, signature, secret) {
    const expected = crypto_1.default.createHmac("sha256", secret).update(`${orderId}|${paymentId}`).digest("hex");
    return safeEqual(expected, signature);
}
function verifyWebhookSignature(rawBody, signature, secret) {
    const expected = crypto_1.default.createHmac("sha256", secret).update(rawBody).digest("hex");
    return safeEqual(expected, signature);
}
function safeEqual(expected, received) {
    const a = Buffer.from(expected);
    const b = Buffer.from(received);
    if (a.length !== b.length)
        return false;
    return crypto_1.default.timingSafeEqual(a, b);
}
function transitionDonationStatus(current, event) {
    if (current === "REFUNDED")
        return "REFUNDED";
    if (current === "SUCCESS" && event !== "refund")
        return "SUCCESS";
    if (event === "capture" || event === "verify")
        return "SUCCESS";
    if (event === "fail" || event === "reject_manual")
        return "FAILED";
    if (event === "refund")
        return current === "SUCCESS" ? "REFUNDED" : current;
    return current;
}
function canManuallyVerify(current) {
    return current === "PENDING_VERIFICATION";
}
function buildUpiIntent(input) {
    const params = new URLSearchParams({
        pa: input.upiId,
        pn: input.payeeName,
        cu: "INR",
        tn: input.note,
    });
    if (input.amountPaise > 0)
        params.set("am", (input.amountPaise / 100).toFixed(2));
    return `upi://pay?${params.toString()}`;
}
