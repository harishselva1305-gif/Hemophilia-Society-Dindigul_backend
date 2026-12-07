"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.s3Configured = exports.emailConfigured = exports.razorpayConfigured = exports.env = void 0;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const dotenv_1 = __importDefault(require("dotenv"));
const zod_1 = require("zod");
function loadEnvFile() {
    const candidates = [
        path_1.default.resolve(process.cwd(), ".env"),
        path_1.default.resolve(process.cwd(), "backend/.env"),
        path_1.default.resolve(process.cwd(), "../.env"),
    ];
    for (const file of candidates) {
        if (fs_1.default.existsSync(file)) {
            dotenv_1.default.config({ path: file });
            return;
        }
    }
    dotenv_1.default.config();
}
loadEnvFile();
const schema = zod_1.z.object({
    NODE_ENV: zod_1.z.enum(["development", "test", "production"]).default("development"),
    PORT: zod_1.z.coerce.number().default(4000),
    DATABASE_URL: zod_1.z.string().min(1),
    JWT_SECRET: zod_1.z.string().min(16),
    JWT_EXPIRES_IN: zod_1.z.string().default("8h"),
    CLIENT_ORIGIN: zod_1.z.string().default("http://localhost:5173"),
    RAZORPAY_KEY_ID: zod_1.z.string().optional().default(""),
    RAZORPAY_KEY_SECRET: zod_1.z.string().optional().default(""),
    RAZORPAY_WEBHOOK_SECRET: zod_1.z.string().optional().default(""),
    SMTP_HOST: zod_1.z.string().optional().default(""),
    SMTP_PORT: zod_1.z.coerce.number().default(587),
    SMTP_USER: zod_1.z.string().optional().default(""),
    SMTP_PASS: zod_1.z.string().optional().default(""),
    SMTP_FROM: zod_1.z.string().optional().default(""),
    S3_BUCKET: zod_1.z.string().optional().default(""),
    S3_REGION: zod_1.z.string().optional().default(""),
    S3_ACCESS_KEY_ID: zod_1.z.string().optional().default(""),
    S3_SECRET_ACCESS_KEY: zod_1.z.string().optional().default(""),
    S3_PUBLIC_BASE_URL: zod_1.z.string().optional().default(""),
    ADMIN_EMAIL: zod_1.z.string().email().default("admin@hsd.local"),
    ADMIN_PASSWORD: zod_1.z.string().optional().default(""),
    ADMIN_NAME: zod_1.z.string().default("HSD Administrator"),
});
exports.env = schema.parse(process.env);
exports.razorpayConfigured = Boolean(exports.env.RAZORPAY_KEY_ID && exports.env.RAZORPAY_KEY_SECRET);
exports.emailConfigured = Boolean(exports.env.SMTP_HOST && exports.env.SMTP_FROM);
exports.s3Configured = Boolean(exports.env.S3_BUCKET && exports.env.S3_REGION && exports.env.S3_ACCESS_KEY_ID && exports.env.S3_SECRET_ACCESS_KEY && exports.env.S3_PUBLIC_BASE_URL);
