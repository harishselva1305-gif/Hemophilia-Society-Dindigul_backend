"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.requireAuth = requireAuth;
exports.optionalAuth = optionalAuth;
exports.signToken = signToken;
exports.requireRoles = requireRoles;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const env_1 = require("../config/env");
const prisma_1 = require("../lib/prisma");
const http_1 = require("../utils/http");
async function requireAuth(req, _res, next) {
    try {
        req.user = await resolveUser(req);
        next();
    }
    catch (error) {
        next(error);
    }
}
async function optionalAuth(req, _res, next) {
    try {
        const header = req.header("authorization");
        const cookieToken = req.cookies?.hsd_access;
        if (header || cookieToken)
            req.user = await resolveUser(req);
        next();
    }
    catch {
        next();
    }
}
async function resolveUser(req) {
    const header = req.header("authorization");
    const bearer = header?.startsWith("Bearer ") ? header.slice(7) : undefined;
    const token = bearer || req.cookies?.hsd_access;
    if (!token)
        throw new http_1.HttpError(401, "Sign in required.", "UNAUTHORIZED");
    let payload;
    try {
        payload = jsonwebtoken_1.default.verify(token, env_1.env.JWT_SECRET, { algorithms: ["HS256"] });
    }
    catch {
        throw new http_1.HttpError(401, "Your session has ended. Sign in again.", "UNAUTHORIZED");
    }
    const user = await prisma_1.prisma.user.findUnique({
        where: { id: payload.sub },
        include: { role: true },
    });
    if (!user || !user.isActive)
        throw new http_1.HttpError(401, "Sign in required.", "UNAUTHORIZED");
    return { id: user.id, email: user.email, name: user.name, role: user.role.name };
}
function signToken(user) {
    return jsonwebtoken_1.default.sign({ sub: user.id, role: user.role }, env_1.env.JWT_SECRET, {
        algorithm: "HS256",
        expiresIn: env_1.env.JWT_EXPIRES_IN,
    });
}
function requireRoles(...roles) {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({ error: { code: "UNAUTHORIZED", message: "Sign in required." } });
        }
        if (!roles.includes(req.user.role)) {
            return res.status(403).json({ error: { code: "FORBIDDEN", message: "Your account cannot access this area." } });
        }
        next();
    };
}
