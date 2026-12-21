"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.uploadDir = void 0;
exports.assertImageFile = assertImageFile;
exports.storeImage = storeImage;
exports.assertManagedImageUrl = assertManagedImageUrl;
exports.storePdf = storePdf;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const crypto_1 = __importDefault(require("crypto"));
const client_s3_1 = require("@aws-sdk/client-s3");
const env_1 = require("../config/env");
const http_1 = require("./http");
exports.uploadDir = path_1.default.resolve(process.cwd(), "uploads");
const types = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
};
function assertImageFile(file) {
    const kind = types[file.mimetype];
    const detected = detectImage(file.buffer);
    if (!kind || !detected || kind !== detected) {
        throw new http_1.HttpError(400, "Only JPG, PNG, and WebP images are allowed.", "INVALID_FILE");
    }
    if (file.size > 5 * 1024 * 1024) {
        throw new http_1.HttpError(400, "Images must be 5 MB or smaller.", "FILE_TOO_LARGE");
    }
    return detected;
}
async function storeImage(file) {
    const ext = assertImageFile(file);
    const filename = `${Date.now()}-${crypto_1.default.randomBytes(8).toString("hex")}.${ext}`;
    if (env_1.s3Configured) {
        const client = new client_s3_1.S3Client({
            region: env_1.env.S3_REGION,
            credentials: {
                accessKeyId: env_1.env.S3_ACCESS_KEY_ID,
                secretAccessKey: env_1.env.S3_SECRET_ACCESS_KEY,
            },
        });
        await client.send(new client_s3_1.PutObjectCommand({
            Bucket: env_1.env.S3_BUCKET,
            Key: `hsd/${filename}`,
            Body: file.buffer,
            ContentType: file.mimetype,
        }));
        return `${env_1.env.S3_PUBLIC_BASE_URL.replace(/\/$/, "")}/hsd/${filename}`;
    }
    await fs_1.default.promises.mkdir(exports.uploadDir, { recursive: true });
    await fs_1.default.promises.writeFile(path_1.default.join(exports.uploadDir, filename), file.buffer);
    return `/uploads/${filename}`;
}
function assertManagedImageUrl(url) {
    if (!url)
        return;
    if (url.startsWith("/uploads/") && !url.includes(".."))
        return;
    if (env_1.env.S3_PUBLIC_BASE_URL && url.startsWith(env_1.env.S3_PUBLIC_BASE_URL))
        return;
    throw new http_1.HttpError(400, "Upload the image through the admin panel.", "INVALID_IMAGE_URL");
}
function detectImage(buf) {
    if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff)
        return "jpg";
    if (buf.length > 8 &&
        buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
        return "png";
    }
    if (buf.length > 12 && buf.subarray(0, 4).toString() === "RIFF" && buf.subarray(8, 12).toString() === "WEBP") {
        return "webp";
    }
    return null;
}
async function storePdf(file) {
    if (file.mimetype !== "application/pdf" || file.buffer.subarray(0, 5).toString() !== "%PDF-") {
        throw new http_1.HttpError(400, "Only valid PDF files are allowed.", "INVALID_FILE");
    }
    if (file.size > 20 * 1024 * 1024)
        throw new http_1.HttpError(400, "PDF files must be 20 MB or smaller.", "FILE_TOO_LARGE");
    const filename = `${Date.now()}-${crypto_1.default.randomBytes(8).toString("hex")}.pdf`;
    await fs_1.default.promises.mkdir(exports.uploadDir, { recursive: true });
    await fs_1.default.promises.writeFile(path_1.default.join(exports.uploadDir, filename), file.buffer);
    return `/uploads/${filename}`;
}
