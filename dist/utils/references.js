"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.makeReference = makeReference;
exports.makeAccessToken = makeAccessToken;
exports.formatInrFromPaise = formatInrFromPaise;
const crypto_1 = __importDefault(require("crypto"));
function makeReference(prefix) {
    const year = new Date().getFullYear();
    const rand = crypto_1.default.randomBytes(4).toString("hex").toUpperCase();
    return `HSD-${prefix}-${year}-${rand}`;
}
function makeAccessToken() {
    return crypto_1.default.randomBytes(32).toString("hex");
}
function formatInrFromPaise(paise) {
    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        minimumFractionDigits: 2,
    }).format(paise / 100);
}
