import bcrypt from "bcryptjs";
import type { Request, Response } from "express";
import { env } from "../config/env";
import { prisma } from "../lib/prisma";
import { signToken } from "../middleware/auth";
import { writeAudit } from "../utils/audit";
import { asyncHandler, HttpError } from "../utils/http";

const cookieOptions = {
  httpOnly: true,
  sameSite: env.NODE_ENV === "production" ? ("none" as const) : ("lax" as const),
  secure: env.NODE_ENV === "production",
  maxAge: 8 * 60 * 60 * 1000,
  path: "/",
};

export const login = asyncHandler(async (req: Request, res: Response) => {
  const { email, password } = req.body as { email: string; password: string };
  const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() }, include: { role: true } });
  const valid = user ? await bcrypt.compare(password, user.passwordHash) : false;
  if (!user || !user.isActive || !valid) {
    throw new HttpError(401, "Email or password is incorrect.", "INVALID_CREDENTIALS");
  }
  const token = signToken({ id: user.id, role: user.role.name });
  res.cookie("hsd_access", token, cookieOptions);
  await writeAudit({ userId: user.id, action: "auth.login", entity: "user", entityId: user.id });
  res.json({
    data: {
      token,
      user: { id: user.id, email: user.email, name: user.name, role: user.role.name },
    },
  });
});

export const logout = asyncHandler(async (req: Request, res: Response) => {
  if (req.user) {
    await writeAudit({ userId: req.user.id, action: "auth.logout", entity: "user", entityId: req.user.id });
  }
  res.clearCookie("hsd_access", { path: "/", sameSite: cookieOptions.sameSite, secure: cookieOptions.secure });
  res.json({ data: { ok: true } });
});

export const me = asyncHandler(async (req: Request, res: Response) => {
  res.json({ data: req.user });
});
