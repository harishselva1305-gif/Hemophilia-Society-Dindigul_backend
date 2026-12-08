"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.donationListSelect = void 0;
exports.createDonation = createDonation;
exports.createRazorpayPayment = createRazorpayPayment;
exports.verifyCheckoutSignature = verifyCheckoutSignature;
exports.refreshFromGateway = refreshFromGateway;
exports.markPaid = markPaid;
exports.markFailed = markFailed;
exports.markRefunded = markRefunded;
exports.submitUpiReference = submitUpiReference;
exports.manuallyVerify = manuallyVerify;
exports.findDonorDonation = findDonorDonation;
exports.publicDonation = publicDonation;
exports.donationForReceipt = donationForReceipt;
exports.resolveDonationIdFromPayment = resolveDonationIdFromPayment;
const razorpay_1 = __importDefault(require("razorpay"));
const qrcode_1 = __importDefault(require("qrcode"));
const env_1 = require("../config/env");
const prisma_1 = require("../lib/prisma");
const audit_1 = require("../utils/audit");
const http_1 = require("../utils/http");
const mailer_1 = require("../utils/mailer");
const payments_1 = require("../utils/payments");
const references_1 = require("../utils/references");
async function createUpiQr(amountPaise, description, donationId) {
    const auth = Buffer.from(`${env_1.env.RAZORPAY_KEY_ID}:${env_1.env.RAZORPAY_KEY_SECRET}`).toString("base64");
    const qrRequest = {
        type: "upi_qr",
        name: "HSD Donation",
        usage: "single_use",
        description,
        notes: { donationId },
    };
    if (amountPaise > 0) {
        qrRequest.fixed_amount = true;
        qrRequest.payment_amount = amountPaise;
    }
    const response = await fetch("https://api.razorpay.com/v1/payments/qr_codes", {
        method: "POST",
        headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/json" },
        body: JSON.stringify(qrRequest),
    });
    if (!response.ok)
        return null;
    return (await response.json());
}
function razorpay() {
    if (!env_1.razorpayConfigured) {
        throw new http_1.HttpError(503, "Online card and UPI checkout is not configured yet. You can use the society's UPI QR if it is published.", "PAYMENTS_NOT_CONFIGURED");
    }
    return new razorpay_1.default({ key_id: env_1.env.RAZORPAY_KEY_ID, key_secret: env_1.env.RAZORPAY_KEY_SECRET });
}
async function createDonation(input) {
    const manual = input.paymentMethod !== "RAZORPAY";
    if (manual) {
        const settings = await prisma_1.prisma.adminSetting.findUnique({ where: { id: "default" } });
        if (!settings?.upiId) {
            throw new http_1.HttpError(503, "The society has not published a UPI ID yet.", "UPI_NOT_CONFIGURED");
        }
    }
    const donation = await prisma_1.prisma.donation.create({
        data: {
            referenceNumber: (0, references_1.makeReference)("D"),
            accessToken: (0, references_1.makeAccessToken)(),
            amountPaise: input.amountPaise,
            donorName: input.donorName,
            email: input.email,
            mobile: input.mobile,
            message: input.message || null,
            isAnonymous: input.isAnonymous,
            paymentMethod: input.paymentMethod,
            upiTransactionRef: input.upiTransactionRef || null,
            status: "PENDING",
        },
    });
    if (!manual)
        return { donation, upi: null };
    if (env_1.razorpayConfigured) {
        try {
            const qr = await createUpiQr(0, donation.referenceNumber, donation.id);
            if (qr?.id || qr?.image_url) {
                await prisma_1.prisma.paymentTransaction.create({
                    data: {
                        donationId: donation.id,
                        gateway: "razorpay",
                        qrCodeId: qr.id,
                        qrImageUrl: qr.image_url,
                        status: "created",
                    },
                });
            }
        }
        catch {
            // Fall back to the configured static QR below.
        }
    }
    const upi = await upiDetails(donation);
    return { donation, upi };
}
async function upiDetails(donation) {
    const settings = await prisma_1.prisma.adminSetting.findUnique({ where: { id: "default" } });
    if (!settings?.upiId)
        return null;
    const transaction = await prisma_1.prisma.paymentTransaction.findFirst({
        where: { donationId: donation.id, qrImageUrl: { not: null } },
        orderBy: { createdAt: "desc" },
    });
    const intent = (0, payments_1.buildUpiIntent)({
        upiId: settings.upiId,
        payeeName: settings.orgNameEn || "Hemophilia Society Dindigul",
        amountPaise: donation.amountPaise,
        note: donation.referenceNumber,
    });
    const generatedQr = await qrcode_1.default.toDataURL(intent, { margin: 1, width: 320 });
    return {
        upiId: settings.upiId,
        upiIntent: intent,
        qrImageUrl: transaction?.qrImageUrl || settings.staticQrImageUrl || "",
        generatedQr,
    };
}
async function createRazorpayPayment(donationId) {
    const donation = await prisma_1.prisma.donation.findUnique({ where: { id: donationId } });
    if (!donation)
        throw new http_1.HttpError(404, "Donation not found.", "NOT_FOUND");
    if (donation.status === "SUCCESS")
        throw new http_1.HttpError(409, "This donation is already paid.", "ALREADY_PAID");
    if (donation.paymentMethod !== "RAZORPAY") {
        throw new http_1.HttpError(400, "This donation uses manual UPI verification.", "WRONG_METHOD");
    }
    const client = razorpay();
    const order = await client.orders.create({
        amount: donation.amountPaise,
        currency: "INR",
        receipt: donation.referenceNumber.slice(0, 40),
        notes: { donationId: donation.id },
    });
    let qrImageUrl = null;
    let qrCodeId = null;
    try {
        const qr = await createUpiQr(donation.amountPaise, donation.referenceNumber, donation.id);
        qrCodeId = qr?.id ?? null;
        qrImageUrl = qr?.image_url ?? null;
    }
    catch {
        qrImageUrl = null;
    }
    await prisma_1.prisma.paymentTransaction.create({
        data: {
            donationId: donation.id,
            gateway: "razorpay",
            gatewayOrderId: order.id,
            qrCodeId,
            qrImageUrl,
            status: "created",
        },
    });
    return {
        keyId: env_1.env.RAZORPAY_KEY_ID,
        orderId: order.id,
        amountPaise: donation.amountPaise,
        currency: "INR",
        donationId: donation.id,
        referenceNumber: donation.referenceNumber,
        accessToken: donation.accessToken,
        qrImageUrl,
    };
}
async function verifyCheckoutSignature(input) {
    if (!env_1.env.RAZORPAY_KEY_SECRET) {
        throw new http_1.HttpError(503, "Payment verification is not configured.", "PAYMENTS_NOT_CONFIGURED");
    }
    const valid = (0, payments_1.verifyPaymentSignature)(input.orderId, input.paymentId, input.signature, env_1.env.RAZORPAY_KEY_SECRET);
    if (!valid)
        throw new http_1.HttpError(400, "Payment verification failed.", "INVALID_SIGNATURE");
    const transaction = await prisma_1.prisma.paymentTransaction.findUnique({ where: { gatewayOrderId: input.orderId } });
    if (!transaction || transaction.donationId !== input.donationId) {
        throw new http_1.HttpError(400, "Payment does not match this donation.", "MISMATCH");
    }
    return markPaid({
        donationId: input.donationId,
        orderId: input.orderId,
        paymentId: input.paymentId,
        signature: input.signature,
    });
}
async function refreshFromGateway(donationId, accessToken) {
    const donation = await ownedDonation(donationId, accessToken);
    if (donation.status === "SUCCESS" || donation.status === "REFUNDED")
        return publicDonation(donation);
    if (!env_1.razorpayConfigured)
        return publicDonation(donation);
    const qrTransaction = await prisma_1.prisma.paymentTransaction.findFirst({
        where: { donationId, qrCodeId: { not: null } },
        orderBy: { createdAt: "desc" },
    });
    if (qrTransaction?.qrCodeId) {
        const auth = Buffer.from(`${env_1.env.RAZORPAY_KEY_ID}:${env_1.env.RAZORPAY_KEY_SECRET}`).toString("base64");
        const response = await fetch(`https://api.razorpay.com/v1/qr_codes/${encodeURIComponent(qrTransaction.qrCodeId)}/payments`, {
            headers: { Authorization: `Basic ${auth}` },
        });
        if (response.ok) {
            const result = await response.json();
            const captured = result.items?.find((item) => item.status === "captured" || item.status === "authorized");
            if (captured) {
                return markPaid({
                    donationId,
                    paymentId: captured.id,
                    amountPaise: captured.amount,
                });
            }
        }
    }
    const transaction = await prisma_1.prisma.paymentTransaction.findFirst({
        where: { donationId, gatewayOrderId: { not: null } },
        orderBy: { createdAt: "desc" },
    });
    if (!transaction?.gatewayOrderId)
        return publicDonation(donation);
    const client = razorpay();
    const result = (await client.orders.fetchPayments(transaction.gatewayOrderId));
    const captured = result.items?.find((item) => item.status === "captured" || item.status === "authorized");
    if (!captured)
        return publicDonation(donation);
    const updated = await markPaid({ donationId, orderId: transaction.gatewayOrderId, paymentId: captured.id, amountPaise: captured.amount });
    return updated;
}
async function markPaid(input) {
    const updated = await prisma_1.prisma.$transaction(async (tx) => {
        const donation = await tx.donation.findUnique({ where: { id: input.donationId } });
        if (!donation)
            throw new http_1.HttpError(404, "Donation not found.", "NOT_FOUND");
        const next = (0, payments_1.transitionDonationStatus)(donation.status, "capture");
        if (donation.status === "SUCCESS" || donation.status === "REFUNDED")
            return donation;
        if (input.orderId) {
            await tx.paymentTransaction.updateMany({
                where: { donationId: donation.id, gatewayOrderId: input.orderId },
                data: {
                    gatewayPaymentId: input.paymentId,
                    gatewaySignature: input.signature,
                    status: "captured",
                },
            });
        }
        else {
            await tx.paymentTransaction.updateMany({
                where: { donationId: donation.id, gatewayPaymentId: null },
                data: {
                    gatewayPaymentId: input.paymentId,
                    gatewaySignature: input.signature,
                    status: "captured",
                },
            });
        }
        return tx.donation.update({
            where: { id: donation.id },
            data: {
                status: next,
                ...(input.amountPaise && input.amountPaise > 0 ? { amountPaise: input.amountPaise } : {}),
                receiptNumber: donation.receiptNumber ?? (0, references_1.makeReference)("R"),
            },
        });
    });
    await notifySuccess(updated);
    return publicDonation(updated);
}
async function markFailed(donationId) {
    const donation = await prisma_1.prisma.donation.findUnique({ where: { id: donationId } });
    if (!donation)
        return;
    const next = (0, payments_1.transitionDonationStatus)(donation.status, "fail");
    if (next === donation.status)
        return;
    await prisma_1.prisma.donation.update({ where: { id: donationId }, data: { status: next } });
}
async function markRefunded(donationId) {
    const donation = await prisma_1.prisma.donation.findUnique({ where: { id: donationId } });
    if (!donation)
        return;
    const next = (0, payments_1.transitionDonationStatus)(donation.status, "refund");
    if (next === donation.status)
        return;
    await prisma_1.prisma.donation.update({ where: { id: donationId }, data: { status: next } });
}
async function submitUpiReference(donationId, accessToken, upiTransactionRef, amountPaise) {
    const donation = await ownedDonation(donationId, accessToken);
    if (donation.status !== "PENDING_VERIFICATION") {
        throw new http_1.HttpError(409, "This donation is not waiting for a UPI reference.", "INVALID_STATE");
    }
    if (donation.amountPaise === 0 && amountPaise === undefined) {
        throw new http_1.HttpError(400, "Enter the amount paid before submitting the UPI reference.", "AMOUNT_REQUIRED");
    }
    if (donation.amountPaise > 0 && amountPaise !== undefined && donation.amountPaise !== amountPaise) {
        throw new http_1.HttpError(409, "The donation amount has already been set.", "INVALID_AMOUNT");
    }
    const updated = await prisma_1.prisma.donation.update({
        where: { id: donation.id },
        data: { upiTransactionRef, ...(amountPaise === undefined ? {} : { amountPaise }) },
    });
    return publicDonation(updated);
}
async function manuallyVerify(donationId, action, adminId) {
    const donation = await prisma_1.prisma.donation.findUnique({ where: { id: donationId } });
    if (!donation)
        throw new http_1.HttpError(404, "Donation not found.", "NOT_FOUND");
    if (!(0, payments_1.canManuallyVerify)(donation.status)) {
        throw new http_1.HttpError(409, "Only donations waiting for UPI verification can be reviewed here.", "INVALID_STATE");
    }
    if (action === "approve" && donation.amountPaise <= 0) {
        throw new http_1.HttpError(409, "The donor must submit the paid amount and UPI reference before verification.", "PAYMENT_DETAILS_REQUIRED");
    }
    const event = action === "approve" ? "verify" : "reject_manual";
    const updated = await prisma_1.prisma.donation.update({
        where: { id: donation.id },
        data: {
            status: (0, payments_1.transitionDonationStatus)(donation.status, event),
            receiptNumber: action === "approve" ? donation.receiptNumber ?? (0, references_1.makeReference)("R") : donation.receiptNumber,
            verifiedById: adminId,
            verifiedAt: new Date(),
        },
    });
    await (0, audit_1.writeAudit)({
        userId: adminId,
        action: action === "approve" ? "donation.verify" : "donation.reject",
        entity: "donation",
        entityId: donation.id,
    });
    if (updated.status === "SUCCESS")
        await notifySuccess(updated);
    return updated;
}
async function findDonorDonation(id, token) {
    const donation = await ownedDonation(id, token);
    return publicDonation(donation);
}
async function ownedDonation(id, token) {
    const donation = await prisma_1.prisma.donation.findUnique({ where: { id } });
    if (!donation || donation.accessToken !== token)
        throw new http_1.HttpError(404, "Donation not found.", "NOT_FOUND");
    return donation;
}
function publicDonation(donation) {
    return {
        id: donation.id,
        referenceNumber: donation.referenceNumber,
        receiptNumber: donation.receiptNumber,
        amountPaise: donation.amountPaise,
        status: donation.status,
        paymentMethod: donation.paymentMethod,
        isAnonymous: donation.isAnonymous,
        donorName: donation.isAnonymous ? "Anonymous" : donation.donorName,
        email: donation.email,
        createdAt: donation.createdAt,
        accessToken: donation.accessToken,
    };
}
async function donationForReceipt(id, token) {
    const donation = await ownedDonation(id, token);
    if (donation.status !== "SUCCESS" || !donation.receiptNumber) {
        throw new http_1.HttpError(409, "A receipt is available only after the payment is verified.", "RECEIPT_NOT_READY");
    }
    const settings = await prisma_1.prisma.adminSetting.findUnique({ where: { id: "default" } });
    const transaction = await prisma_1.prisma.paymentTransaction.findFirst({
        where: { donationId: id, gatewayPaymentId: { not: null } },
        orderBy: { createdAt: "desc" },
    });
    return {
        donation,
        orgName: settings?.orgNameEn || "Hemophilia Society Dindigul",
        paymentReference: transaction?.gatewayPaymentId || donation.upiTransactionRef || donation.referenceNumber,
    };
}
async function notifySuccess(donation) {
    if (donation.status !== "SUCCESS" || !donation.receiptNumber)
        return;
    try {
        await (0, mailer_1.sendMail)({
            to: donation.email,
            subject: `Donation received — ${donation.receiptNumber}`,
            text: [
                "Thank you for supporting Hemophilia Society Dindigul.",
                `Receipt number: ${donation.receiptNumber}`,
                `Reference: ${donation.referenceNumber}`,
                `Amount: ${(0, references_1.formatInrFromPaise)(donation.amountPaise)}`,
                "You can download the receipt from the confirmation page on the website.",
            ].join("\n"),
        });
    }
    catch (error) {
        console.error("Donation email failed", error);
    }
}
async function resolveDonationIdFromPayment(payment) {
    if (payment.notes?.donationId)
        return payment.notes.donationId;
    if (payment.qr_code_id) {
        const transaction = await prisma_1.prisma.paymentTransaction.findFirst({ where: { qrCodeId: payment.qr_code_id } });
        if (transaction)
            return transaction.donationId;
    }
    if (payment.order_id) {
        const transaction = await prisma_1.prisma.paymentTransaction.findUnique({ where: { gatewayOrderId: payment.order_id } });
        if (transaction)
            return transaction.donationId;
    }
    return null;
}
exports.donationListSelect = {
    id: true,
    referenceNumber: true,
    receiptNumber: true,
    amountPaise: true,
    donorName: true,
    email: true,
    mobile: true,
    message: true,
    isAnonymous: true,
    status: true,
    paymentMethod: true,
    upiTransactionRef: true,
    verifiedAt: true,
    createdAt: true,
};
