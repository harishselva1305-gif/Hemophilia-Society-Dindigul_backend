"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.me = exports.logout = exports.login = void 0;
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const env_1 = require("../config/env");
const prisma_1 = require("../lib/prisma");
const auth_1 = require("../middleware/auth");
const audit_1 = require("../utils/audit");
const http_1 = require("../utils/http");
const cookieOptions = {
    httpOnly: true,
    sameSite: env_1.env.NODE_ENV === "production" ? "none" : "lax",
    secure: env_1.env.NODE_ENV === "production",
    maxAge: 8 * 60 * 60 * 1000,
    path: "/",
};
exports.login = (0, http_1.asyncHandler)(async (req, res) => {
    const { email, password } = req.body;
    const user = await prisma_1.prisma.user.findUnique({ where: { email: email.toLowerCase() }, include: { role: true } });
    const valid = user ? await bcryptjs_1.default.compare(password, user.passwordHash) : false;
    if (!user || !user.isActive || !valid) {
        throw new http_1.HttpError(401, "Email or password is incorrect.", "INVALID_CREDENTIALS");
    }
    const token = (0, auth_1.signToken)({ id: user.id, role: user.role.name });
    res.cookie("hsd_access", token, cookieOptions);
    await (0, audit_1.writeAudit)({ userId: user.id, action: "auth.login", entity: "user", entityId: user.id });
    res.json({
        data: {
            token,
            user: { id: user.id, email: user.email, name: user.name, role: user.role.name },
        },
    });
});
exports.logout = (0, http_1.asyncHandler)(async (req, res) => {
    if (req.user) {
        await (0, audit_1.writeAudit)({ userId: req.user.id, action: "auth.logout", entity: "user", entityId: req.user.id });
    }
    res.clearCookie("hsd_access", { path: "/", sameSite: cookieOptions.sameSite, secure: cookieOptions.secure });
    res.json({ data: { ok: true } });
});
exports.me = (0, http_1.asyncHandler)(async (req, res) => {
    res.json({ data: req.user });
});
