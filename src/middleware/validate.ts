import type { NextFunction, Request, Response } from "express";
import type { ZodTypeAny } from "zod";

export function validate(schema: ZodTypeAny) {
  return (req: Request, res: Response, next: NextFunction) => {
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
    const data = parsed.data as { body?: unknown; query?: unknown; params?: unknown };
    if (data.body !== undefined) req.body = data.body;
    if (data.query !== undefined) req.query = data.query as Request["query"];
    if (data.params !== undefined) req.params = data.params as Request["params"];
    next();
  };
}
