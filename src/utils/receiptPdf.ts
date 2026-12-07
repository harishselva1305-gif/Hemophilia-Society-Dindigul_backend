import PDFDocument from "pdfkit";
import { formatInrFromPaise } from "./references";

export function buildReceiptPdf(input: {
  orgName: string;
  receiptNumber: string;
  referenceNumber: string;
  amountPaise: number;
  donorName: string;
  email: string;
  paymentReference: string;
  donatedAt: Date;
  anonymous: boolean;
}) {
  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 48 });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk) => chunks.push(chunk as Buffer));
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
    doc.text(`Amount: ${formatInrFromPaise(input.amountPaise)}`);
    doc.text(`Donor: ${input.anonymous ? "Anonymous" : pdfSafe(input.donorName)}`);
    doc.text(`Email: ${input.email}`);
    doc.text(`Payment reference: ${pdfSafe(input.paymentReference) || "—"}`);
    doc.moveDown(1);
    doc.fontSize(10).fillColor("#334155").text(
      "This receipt confirms a donation recorded by Hemophilia Society Dindigul after payment verification. Tax exemption details, if any, must be confirmed by the society. This document is not medical advice.",
      { width: 500 },
    );
    doc.end();
  });
}

function pdfSafe(value: string) {
  return value.replace(/[^\x09\x0A\x0D\x20-\x7E]/g, "");
}
