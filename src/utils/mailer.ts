import nodemailer from "nodemailer";
import { emailConfigured, env } from "../config/env";

export async function sendMail(input: { to: string; subject: string; text: string }) {
  if (!emailConfigured) return { sent: false as const, reason: "not_configured" as const };
  const transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
  });
  await transporter.sendMail({
    from: env.SMTP_FROM,
    to: input.to,
    subject: input.subject,
    text: input.text,
  });
  return { sent: true as const };
}
