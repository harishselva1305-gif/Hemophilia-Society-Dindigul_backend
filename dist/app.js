"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createApp = createApp;
const cookie_parser_1 = __importDefault(require("cookie-parser"));
const cors_1 = __importDefault(require("cors"));
const express_1 = __importDefault(require("express"));
const helmet_1 = __importDefault(require("helmet"));
const env_1 = require("./config/env");
const donationController_1 = require("./controllers/donationController");
const errorHandler_1 = require("./middleware/errorHandler");
const rateLimit_1 = require("./middleware/rateLimit");
const routes_1 = __importDefault(require("./routes"));
const storage_1 = require("./utils/storage");
function createApp() {
    const app = (0, express_1.default)();
    app.set("trust proxy", 1);
    app.disable("x-powered-by");
    app.use((0, helmet_1.default)({
        crossOriginResourcePolicy: { policy: "cross-origin" },
    }));
    app.use((0, cors_1.default)({
        origin: env_1.env.CLIENT_ORIGIN.split(",").map((origin) => origin.trim()),
        credentials: true,
    }));
    app.get("/", (_req, res) => res.redirect(302, env_1.env.CLIENT_ORIGIN.split(",")[0].trim()));
    app.post("/api/payments/webhook", express_1.default.raw({ type: "application/json" }), donationController_1.webhook);
    app.use(express_1.default.json({ limit: "1mb" }));
    app.use((0, cookie_parser_1.default)());
    app.use("/uploads", express_1.default.static(storage_1.uploadDir, { index: false }));
    app.use("/api", rateLimit_1.apiLimiter, routes_1.default);
    app.use(errorHandler_1.errorHandler);
    return app;
}
