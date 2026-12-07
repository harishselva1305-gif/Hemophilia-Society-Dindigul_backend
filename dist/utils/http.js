"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.HttpError = void 0;
exports.asyncHandler = asyncHandler;
class HttpError extends Error {
    status;
    code;
    constructor(status, message, code = "ERROR") {
        super(message);
        this.status = status;
        this.code = code;
    }
}
exports.HttpError = HttpError;
function asyncHandler(fn) {
    return (req, res, next) => {
        Promise.resolve(fn(req, res, next)).catch(next);
    };
}
