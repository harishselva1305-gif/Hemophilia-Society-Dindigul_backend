import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { prisma } from "../lib/prisma";
import { HttpError } from "../utils/http";

type TokenPayload = { sub: string; role: "SUPER_ADMIN" | "ADMIN" };

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    req.user = await resolveUser(req);
    next();
  } catch (error) {
    next(error);
  }
}

export async function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const header = req.header("authorization");
    const cookieToken = req.cookies?.hsd_access as string | undefined;
    if (header || cookieToken) req.user = await resolveUser(req);
    next();
  } catch {
    next();
  }
}

async function resolveUser(req: Request) {
  const header = req.header("authorization");
  const bearer = header?.startsWith("Bearer ") ? header.slice(7) : undefined;
  const token = bearer || (req.cookies?.hsd_access as string | undefined);
  if (!token) throw new HttpError(401, "Sign in required.", "UNAUTHORIZED");
  let payload: TokenPayload;
  try {
    payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ["HS256"] }) as TokenPayload;
  } catch {
    throw new HttpError(401, "Your session has ended. Sign in again.", "UNAUTHORIZED");
  }
  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    include: { role: true },
  });
  if (!user || !user.isActive) throw new HttpError(401, "Sign in required.", "UNAUTHORIZED");
  return { id: user.id, email: user.email, name: user.name, role: user.role.name };
}

export function signToken(user: { id: string; role: "SUPER_ADMIN" | "ADMIN" }) {
  return jwt.sign({ sub: user.id, role: user.role }, env.JWT_SECRET, {
    algorithm: "HS256",
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions["expiresIn"],
  });
}
