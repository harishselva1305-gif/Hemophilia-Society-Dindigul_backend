"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildReceiptPdf = buildReceiptPdf;
const pdfkit_1 = __importDefault(require("pdfkit"));
const references_1 = require("./references");
function buildReceiptPdf(input) {
    return new Promise((resolve, reject) => {
        const doc = new pdfkit_1.default({ size: "A4", margin: 48 });
        const chunks = [];
        doc.on("data", (chunk) => chunks.push(chunk));
        doc.on("end", () => resolve(Buffer.concat(chunks)));
        doc.on("error", reject);
        doc.fillColor("#0B2E5B").fontSize(20).text(input.orgName, { align: "left" });
        doc.moveDown(0.2);
        doc.fillColor("#C4161C").fontSize(12).text("Donation receipt");
        doc.moveDown(1);
        doc.fillColor("#142033").fontSize(11);
        doc.text(`Receipt number: ${input.receiptNumber}`);
        doc.text(`Donation reference: ${input.referenceNumber}`);
        doc.text(`Date: ${input.donatedAt.toISOString().slice(0, 10)}`);
        doc.moveDown(0.6);
        doc.text(`Amount: ${(0, references_1.formatInrFromPaise)(input.amountPaise)}`);
        doc.text(`Donor: ${input.anonymous ? "Anonymous" : pdfSafe(input.donorName)}`);
        doc.text(`Email: ${input.email}`);
        doc.text(`Payment reference: ${pdfSafe(input.paymentReference) || "—"}`);
        doc.moveDown(1);
        doc.fontSize(10).fillColor("#334155").text("This receipt confirms a donation recorded by Hemophilia Society Dindigul after payment verification. Tax exemption details, if any, must be confirmed by the society. This document is not medical advice.", { width: 500 });
        doc.end();
    });
}
function pdfSafe(value) {
    return value.replace(/[^\x09\x0A\x0D\x20-\x7E]/g, "");
}
