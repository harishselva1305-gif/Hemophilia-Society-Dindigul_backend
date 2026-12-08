"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.webhook = exports.patchVerify = exports.getDonation = exports.exportDonations = exports.listDonations = exports.getReceipt = exports.postRefreshStatus = exports.getDonationStatus = exports.postUpiReference = exports.postVerify = exports.postCreatePayment = exports.postDonation = void 0;
const env_1 = require("../config/env");
const prisma_1 = require("../lib/prisma");
const donationService_1 = require("../services/donationService");
const csv_1 = require("../utils/csv");
const http_1 = require("../utils/http");
const payments_1 = require("../utils/payments");
const references_1 = require("../utils/references");
const receiptPdf_1 = require("../utils/receiptPdf");
exports.postDonation = (0, http_1.asyncHandler)(async (req, res) => {
    const body = req.body;
    const { donation, upi } = await (0, donationService_1.createDonation)(body);
    res.status(201).json({
        data: {
            id: donation.id,
            referenceNumber: donation.referenceNumber,
            status: donation.status,
            accessToken: donation.accessToken,
            amountPaise: donation.amountPaise,
            upi,
        },
    });
});
exports.postCreatePayment = (0, http_1.asyncHandler)(async (req, res) => {
    const data = await (0, donationService_1.createRazorpayPayment)(req.params.id);
    res.json({ data });
});
exports.postVerify = (0, http_1.asyncHandler)(async (req, res) => {
    const body = req.body;
    const data = await (0, donationService_1.verifyCheckoutSignature)({
        donationId: body.donationId,
        orderId: body.razorpay_order_id,
        paymentId: body.razorpay_payment_id,
        signature: body.razorpay_signature,
    });
    res.json({ data });
});
exports.postUpiReference = (0, http_1.asyncHandler)(async (req, res) => {
    const body = req.body;
    const data = await (0, donationService_1.submitUpiReference)(req.params.id, body.accessToken, body.upiTransactionRef, body.amountPaise);
    res.json({ data });
});
exports.getDonationStatus = (0, http_1.asyncHandler)(async (req, res) => {
    const token = String(req.query.token || "");
    const data = await (0, donationService_1.findDonorDonation)(req.params.id, token);
    res.json({ data });
});
exports.postRefreshStatus = (0, http_1.asyncHandler)(async (req, res) => {
    const token = String(req.query.token || req.body?.accessToken || "");
    if (!token)
        throw new http_1.HttpError(400, "Missing donation access token.", "VALIDATION");
    const data = await (0, donationService_1.refreshFromGateway)(req.params.id, token);
    res.json({ data });
});
exports.getReceipt = (0, http_1.asyncHandler)(async (req, res) => {
    const token = String(req.query.token || "");
    const { donation, orgName, paymentReference } = await (0, donationService_1.donationForReceipt)(req.params.id, token);
    const pdf = await (0, receiptPdf_1.buildReceiptPdf)({
        orgName,
        receiptNumber: donation.receiptNumber,
        referenceNumber: donation.referenceNumber,
        amountPaise: donation.amountPaise,
        donorName: donation.donorName,
        email: donation.email,
        paymentReference,
        donatedAt: donation.createdAt,
        anonymous: donation.isAnonymous,
    });
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename=${donation.receiptNumber}.pdf`);
    res.send(pdf);
});
exports.listDonations = (0, http_1.asyncHandler)(async (req, res) => {
    const query = req.query;
    const where = donationWhere(query);
    const [total, donations] = await Promise.all([
        prisma_1.prisma.donation.count({ where }),
        prisma_1.prisma.donation.findMany({
            where,
            select: donationService_1.donationListSelect,
            orderBy: { createdAt: "desc" },
            skip: (query.page - 1) * query.pageSize,
            take: query.pageSize,
        }),
    ]);
    res.json({ data: donations, meta: { page: query.page, pageSize: query.pageSize, total } });
});
exports.exportDonations = (0, http_1.asyncHandler)(async (req, res) => {
    const query = req.query;
    const donations = await prisma_1.prisma.donation.findMany({
        where: donationWhere({ search: query.search || "", status: query.status || "", from: query.from || "", to: query.to || "" }),
        orderBy: { createdAt: "desc" },
        take: 5000,
    });
    const csv = (0, csv_1.toCsv)(donations.map((donation) => ({
        reference: donation.referenceNumber,
        receipt: donation.receiptNumber || "",
        amount: (0, references_1.formatInrFromPaise)(donation.amountPaise),
        amountPaise: donation.amountPaise,
        donor: donation.donorName,
        email: donation.email,
        mobile: donation.mobile,
        anonymous: donation.isAnonymous ? "yes" : "no",
        status: donation.status,
        method: donation.paymentMethod,
        upiRef: donation.upiTransactionRef || "",
        createdAt: donation.createdAt.toISOString(),
    })));
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", "attachment; filename=hsd-donations.csv");
    res.send(csv);
});
exports.getDonation = (0, http_1.asyncHandler)(async (req, res) => {
    const donation = await prisma_1.prisma.donation.findUnique({
        where: { id: req.params.id },
        include: { transactions: true },
    });
    if (!donation)
        throw new http_1.HttpError(404, "Donation not found.", "NOT_FOUND");
    res.json({ data: donation });
});
exports.patchVerify = (0, http_1.asyncHandler)(async (req, res) => {
    const { action } = req.body;
    const data = await (0, donationService_1.manuallyVerify)(req.params.id, action, req.user.id);
    res.json({ data });
});
exports.webhook = (0, http_1.asyncHandler)(async (req, res) => {
    const raw = Buffer.isBuffer(req.body) ? req.body : Buffer.from(JSON.stringify(req.body ?? {}));
    if (!env_1.env.RAZORPAY_WEBHOOK_SECRET) {
        throw new http_1.HttpError(503, "Webhook secret is not configured.", "PAYMENTS_NOT_CONFIGURED");
    }
    const signature = req.header("x-razorpay-signature") || "";
    if (!(0, payments_1.verifyWebhookSignature)(raw, signature, env_1.env.RAZORPAY_WEBHOOK_SECRET)) {
        throw new http_1.HttpError(400, "Invalid webhook signature.", "INVALID_SIGNATURE");
    }
    const payload = JSON.parse(raw.toString("utf8"));
    const eventId = req.header("x-razorpay-event-id");
    if (!eventId)
        throw new http_1.HttpError(400, "Missing webhook event id.", "VALIDATION");
    try {
        await prisma_1.prisma.paymentWebhookEvent.create({
            data: { eventId, eventType: payload.event || "unknown", payload },
        });
    }
    catch (error) {
        if (typeof error === "object" && error && "code" in error && error.code === "P2002") {
            return res.json({ data: { duplicate: true } });
        }
        throw error;
    }
    const payment = payload.payload?.payment?.entity;
    if (payment && (payload.event === "payment.captured" || payload.event === "qr_code.credited")) {
        const donationId = await (0, donationService_1.resolveDonationIdFromPayment)(payment);
        if (donationId && payment.id) {
            await (0, donationService_1.markPaid)({ donationId, orderId: payment.order_id, paymentId: payment.id, amountPaise: payment.amount });
        }
    }
    if (payment && payload.event === "payment.failed") {
        const donationId = await (0, donationService_1.resolveDonationIdFromPayment)(payment);
        if (donationId)
            await (0, donationService_1.markFailed)(donationId);
    }
    if (payload.event === "refund.processed") {
        const paymentId = payload.payload?.refund?.entity?.payment_id;
        if (paymentId) {
            const transaction = await prisma_1.prisma.paymentTransaction.findUnique({ where: { gatewayPaymentId: paymentId } });
            if (transaction)
                await (0, donationService_1.markRefunded)(transaction.donationId);
        }
    }
    await prisma_1.prisma.paymentWebhookEvent.update({ where: { eventId }, data: { processedAt: new Date() } });
    res.json({ data: { received: true } });
});
function donationWhere(query) {
    const where = {};
    if (["PENDING", "SUCCESS", "FAILED", "PENDING_VERIFICATION", "REFUNDED"].includes(query.status)) {
        where.status = query.status;
    }
    if (query.from || query.to) {
        where.createdAt = {};
        if (query.from)
            where.createdAt.gte = new Date(query.from);
        if (query.to)
            where.createdAt.lte = new Date(query.to);
    }
    if (query.search) {
        where.OR = [
            { donorName: { contains: query.search, mode: "insensitive" } },
            { email: { contains: query.search, mode: "insensitive" } },
            { referenceNumber: { contains: query.search, mode: "insensitive" } },
            { receiptNumber: { contains: query.search, mode: "insensitive" } },
            { upiTransactionRef: { contains: query.search, mode: "insensitive" } },
        ];
    }
    return where;
}
