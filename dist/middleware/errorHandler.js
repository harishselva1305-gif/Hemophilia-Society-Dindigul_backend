"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.errorHandler = errorHandler;
const zod_1 = require("zod");
const client_1 = require("../generated/prisma/client");
const http_1 = require("../utils/http");
function errorHandler(err, _req, res, _next) {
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
