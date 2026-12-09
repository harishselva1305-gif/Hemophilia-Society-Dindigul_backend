import type { Prisma } from "../generated/prisma/client";
import type { Request, Response } from "express";
import { env } from "../config/env";
import { prisma } from "../lib/prisma";
import {
  createDonation,
  createRazorpayPayment,
  donationForReceipt,
  donationListSelect,
  findDonorDonation,
  manuallyVerify,
  markFailed,
  markPaid,
  markRefunded,
  refreshFromGateway,
  resolveDonationIdFromPayment,
  submitUpiReference,
  verifyCheckoutSignature,
} from "../services/donationService";
import { toCsv } from "../utils/csv";
import { asyncHandler, HttpError } from "../utils/http";
import { verifyWebhookSignature } from "../utils/payments";
import { formatInrFromPaise } from "../utils/references";
import { buildReceiptPdf } from "../utils/receiptPdf";

export const postDonation = asyncHandler(async (req: Request, res: Response) => {
  const body = req.body as {
    amountPaise: number;
    donorName: string;
    email: string;
    mobile: string;
    message?: string;
    isAnonymous: boolean;
    paymentMethod: "RAZORPAY" | "UPI_INTENT" | "STATIC_UPI";
    upiTransactionRef?: string;
  };
  const { donation, upi } = await createDonation(body);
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

export const postCreatePayment = asyncHandler(async (req: Request, res: Response) => {
  const data = await createRazorpayPayment(req.params.id);
  res.json({ data });
});

export const postVerify = asyncHandler(async (req: Request, res: Response) => {
  const body = req.body as {
    donationId: string;
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
  };
  const data = await verifyCheckoutSignature({
    donationId: body.donationId,
    orderId: body.razorpay_order_id,
    paymentId: body.razorpay_payment_id,
    signature: body.razorpay_signature,
  });
  res.json({ data });
});

export const postUpiReference = asyncHandler(async (req: Request, res: Response) => {
  const body = req.body as { accessToken: string; upiTransactionRef: string; amountPaise?: number };
  const data = await submitUpiReference(req.params.id, body.accessToken, body.upiTransactionRef, body.amountPaise);
  res.json({ data });
});

export const getDonationStatus = asyncHandler(async (req: Request, res: Response) => {
  const token = String(req.query.token || "");
  const data = await findDonorDonation(req.params.id, token);
  res.json({ data });
});

export const postRefreshStatus = asyncHandler(async (req: Request, res: Response) => {
  const token = String(req.query.token || req.body?.accessToken || "");
  if (!token) throw new HttpError(400, "Missing donation access token.", "VALIDATION");
  const data = await refreshFromGateway(req.params.id, token);
  res.json({ data });
});

export const getReceipt = asyncHandler(async (req: Request, res: Response) => {
  const token = String(req.query.token || "");
  const { donation, orgName, paymentReference } = await donationForReceipt(req.params.id, token);
  const pdf = await buildReceiptPdf({
    orgName,
    receiptNumber: donation.receiptNumber!,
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

export const listDonations = asyncHandler(async (req: Request, res: Response) => {
  const query = req.query as unknown as { page: number; pageSize: number; search: string; status: string; from: string; to: string };
  const where = donationWhere(query);
  const [total, donations] = await Promise.all([
    prisma.donation.count({ where }),
    prisma.donation.findMany({
      where,
      select: donationListSelect,
      orderBy: { createdAt: "desc" },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
  ]);
  res.json({ data: donations, meta: { page: query.page, pageSize: query.pageSize, total } });
});

export const exportDonations = asyncHandler(async (req: Request, res: Response) => {
  const query = req.query as unknown as { search?: string; status?: string; from?: string; to?: string };
  const donations = await prisma.donation.findMany({
    where: donationWhere({ search: query.search || "", status: query.status || "", from: query.from || "", to: query.to || "" }),
    orderBy: { createdAt: "desc" },
    take: 5000,
  });
  const csv = toCsv(
    donations.map((donation) => ({
      reference: donation.referenceNumber,
      receipt: donation.receiptNumber || "",
      amount: formatInrFromPaise(donation.amountPaise),
      amountPaise: donation.amountPaise,
      donor: donation.donorName,
      email: donation.email,
      mobile: donation.mobile,
      anonymous: donation.isAnonymous ? "yes" : "no",
      status: donation.status,
      method: donation.paymentMethod,
      upiRef: donation.upiTransactionRef || "",
      createdAt: donation.createdAt.toISOString(),
    })),
  );
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", "attachment; filename=hsd-donations.csv");
  res.send(csv);
});

export const getDonation = asyncHandler(async (req: Request, res: Response) => {
  const donation = await prisma.donation.findUnique({
    where: { id: req.params.id },
    include: { transactions: true },
  });
  if (!donation) throw new HttpError(404, "Donation not found.", "NOT_FOUND");
  res.json({ data: donation });
});

export const patchVerify = asyncHandler(async (req: Request, res: Response) => {
  const { action } = req.body as { action: "approve" | "reject" };
  const data = await manuallyVerify(req.params.id, action, req.user!.id);
  res.json({ data });
});

export const webhook = asyncHandler(async (req: Request, res: Response) => {
  const raw = Buffer.isBuffer(req.body) ? req.body : Buffer.from(JSON.stringify(req.body ?? {}));
  if (!env.RAZORPAY_WEBHOOK_SECRET) {
    throw new HttpError(503, "Webhook secret is not configured.", "PAYMENTS_NOT_CONFIGURED");
  }
  const signature = req.header("x-razorpay-signature") || "";
  if (!verifyWebhookSignature(raw, signature, env.RAZORPAY_WEBHOOK_SECRET)) {
    throw new HttpError(400, "Invalid webhook signature.", "INVALID_SIGNATURE");
  }
  const payload = JSON.parse(raw.toString("utf8")) as {
    event?: string;
    payload?: {
      payment?: { entity?: PaymentEntity };
      qr_code?: { entity?: { id?: string } };
      refund?: { entity?: { payment_id?: string } };
    };
  };
  const eventId = req.header("x-razorpay-event-id");
  if (!eventId) throw new HttpError(400, "Missing webhook event id.", "VALIDATION");
  try {
    await prisma.paymentWebhookEvent.create({
      data: { eventId, eventType: payload.event || "unknown", payload },
    });
  } catch (error) {
    if (typeof error === "object" && error && "code" in error && (error as { code?: string }).code === "P2002") {
      return res.json({ data: { duplicate: true } });
    }
    throw error;
  }
  const payment = payload.payload?.payment?.entity;
  if (payment && (payload.event === "payment.captured" || payload.event === "qr_code.credited")) {
    const donationId = await resolveDonationIdFromPayment(payment);
    if (donationId && payment.id) {
      await markPaid({ donationId, orderId: payment.order_id, paymentId: payment.id, amountPaise: payment.amount });
    }
  }
  if (payment && payload.event === "payment.failed") {
    const donationId = await resolveDonationIdFromPayment(payment);
    if (donationId) await markFailed(donationId);
  }
  if (payload.event === "refund.processed") {
    const paymentId = payload.payload?.refund?.entity?.payment_id;
    if (paymentId) {
      const transaction = await prisma.paymentTransaction.findUnique({ where: { gatewayPaymentId: paymentId } });
      if (transaction) await markRefunded(transaction.donationId);
    }
  }
  await prisma.paymentWebhookEvent.update({ where: { eventId }, data: { processedAt: new Date() } });
  res.json({ data: { received: true } });
});

type PaymentEntity = {
  id?: string;
  order_id?: string;
  qr_code_id?: string;
  amount?: number;
  notes?: Record<string, string>;
};


function donationWhere(query: { search: string; status: string; from: string; to: string }): Prisma.DonationWhereInput {
  const where: Prisma.DonationWhereInput = {};
  if (["PENDING", "SUCCESS", "FAILED", "PENDING_VERIFICATION", "REFUNDED"].includes(query.status)) {
    where.status = query.status as Prisma.DonationWhereInput["status"];
  }
  if (query.from || query.to) {
    where.createdAt = {};
    if (query.from) where.createdAt.gte = new Date(query.from);
    if (query.to) where.createdAt.lte = new Date(query.to);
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
