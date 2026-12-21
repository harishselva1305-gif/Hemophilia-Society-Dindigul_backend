import fs from "fs";
import path from "path";
import crypto from "crypto";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { env, s3Configured } from "../config/env";
import { HttpError } from "./http";

export const uploadDir = path.resolve(process.cwd(), "uploads");

const types: Record<string, "jpg" | "png" | "webp"> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export function assertImageFile(file: Express.Multer.File) {
  const kind = types[file.mimetype];
  const detected = detectImage(file.buffer);
  if (!kind || !detected || kind !== detected) {
    throw new HttpError(400, "Only JPG, PNG, and WebP images are allowed.", "INVALID_FILE");
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new HttpError(400, "Images must be 5 MB or smaller.", "FILE_TOO_LARGE");
  }
  return detected;
}

export async function storeImage(file: Express.Multer.File) {
  const ext = assertImageFile(file);
  const filename = `${Date.now()}-${crypto.randomBytes(8).toString("hex")}.${ext}`;
  if (s3Configured) {
    const client = new S3Client({
      region: env.S3_REGION,
      credentials: {
        accessKeyId: env.S3_ACCESS_KEY_ID,
        secretAccessKey: env.S3_SECRET_ACCESS_KEY,
      },
    });
    await client.send(
      new PutObjectCommand({
        Bucket: env.S3_BUCKET,
        Key: `hsd/${filename}`,
        Body: file.buffer,
        ContentType: file.mimetype,
      }),
    );
    return `${env.S3_PUBLIC_BASE_URL.replace(/\/$/, "")}/hsd/${filename}`;
  }
  await fs.promises.mkdir(uploadDir, { recursive: true });
  await fs.promises.writeFile(path.join(uploadDir, filename), file.buffer);
  return `/uploads/${filename}`;
}

export function assertManagedImageUrl(url: string) {
  if (!url) return;
  if (url.startsWith("/uploads/") && !url.includes("..")) return;
  if (env.S3_PUBLIC_BASE_URL && url.startsWith(env.S3_PUBLIC_BASE_URL)) return;
  throw new HttpError(400, "Upload the image through the admin panel.", "INVALID_IMAGE_URL");
}

function detectImage(buf: Buffer): "jpg" | "png" | "webp" | null {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpg";
  if (
    buf.length > 8 &&
    buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) {
    return "png";
  }
  if (buf.length > 12 && buf.subarray(0, 4).toString() === "RIFF" && buf.subarray(8, 12).toString() === "WEBP") {
    return "webp";
  }
  return null;
}

export async function storePdf(file: Express.Multer.File) {
  if (file.mimetype !== "application/pdf" || file.buffer.subarray(0, 5).toString() !== "%PDF-") {
    throw new HttpError(400, "Only valid PDF files are allowed.", "INVALID_FILE");
  }
  if (file.size > 20 * 1024 * 1024) throw new HttpError(400, "PDF files must be 20 MB or smaller.", "FILE_TOO_LARGE");
  const filename = `${Date.now()}-${crypto.randomBytes(8).toString("hex")}.pdf`;
  await fs.promises.mkdir(uploadDir, { recursive: true });
  await fs.promises.writeFile(path.join(uploadDir, filename), file.buffer);
  return `/uploads/${filename}`;
}
