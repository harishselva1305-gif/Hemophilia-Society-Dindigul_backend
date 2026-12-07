"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validate = validate;
function validate(schema) {
    return (req, res, next) => {
        const parsed = schema.safeParse({ body: req.body, query: req.query, params: req.params });
        if (!parsed.success) {
            return res.status(400).json({
                error: {
                    code: "VALIDATION",
                    message: "Please check the submitted information.",
                    details: parsed.error.flatten(),
                },
            });
        }
        const data = parsed.data;
        if (data.body !== undefined)
            req.body = data.body;
        if (data.query !== undefined)
            req.query = data.query;
        if (data.params !== undefined)
            req.params = data.params;
        next();
    };
}
