"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.errorHandler = errorHandler;
const zod_1 = require("zod");
const client_1 = require("../generated/prisma/client");
const multer_1 = __importDefault(require("multer"));
const http_1 = require("../utils/http");
function errorHandler(err, _req, res, _next) {
    if (err instanceof multer_1.default.MulterError) {
        const message = err.code === "LIMIT_FILE_SIZE" ? "The selected file is too large. PDFs can be up to 20 MB and images up to 5 MB." : "The upload could not be processed.";
        return res.status(400).json({ error: { code: err.code, message } });
    }
    if (err instanceof zod_1.ZodError) {
        return res.status(400).json({
            error: { code: "VALIDATION", message: "Please check the submitted information.", details: err.flatten() },
        });
    }
    if (err instanceof http_1.HttpError) {
        return res.status(err.status).json({ error: { code: err.code, message: err.message } });
    }
    if (err instanceof client_1.Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        return res.status(409).json({ error: { code: "CONFLICT", message: "This record already exists." } });
    }
    if (err instanceof client_1.Prisma.PrismaClientKnownRequestError && err.code === "P2025") {
        return res.status(404).json({ error: { code: "NOT_FOUND", message: "Record not found." } });
    }
    console.error(err);
    return res.status(500).json({ error: { code: "INTERNAL", message: "Something went wrong. Please try again." } });
}
