import bcrypt from "bcryptjs";
import type { Request, Response } from "express";
import { prisma } from "../lib/prisma";
import { writeAudit } from "../utils/audit";
import { asyncHandler, HttpError } from "../utils/http";

const taskSelect = {
  id: true,
  title: true,
  description: true,
  status: true,
  dueDate: true,
  createdAt: true,
  assignee: { select: { id: true, name: true, email: true, role: { select: { name: true } } } },
  creator: { select: { id: true, name: true } },
} as const;

export const recruiterDashboard = asyncHandler(async (_req: Request, res: Response) => {
  const [totalMembers, pendingMembers, approvedMembers, upcomingEvents, recentApplications] = await Promise.all([
    prisma.member.count(),
    prisma.member.count({ where: { status: "PENDING" } }),
    prisma.member.count({ where: { status: "APPROVED" } }),
    prisma.event.count({ where: { isPublished: true, status: "UPCOMING" } }),
    prisma.member.findMany({
      where: { status: "PENDING" },
      orderBy: { createdAt: "desc" },
      take: 8,
      select: {
        id: true, referenceNumber: true, fullName: true, email: true, mobile: true, status: true, createdAt: true,
        membershipType: { select: { nameEn: true, nameTa: true } },
      },
    }),
  ]);
  res.json({ data: { totalMembers, pendingMembers, approvedMembers, upcomingEvents, recentApplications } });
});

export const employeeDashboard = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user!.id;
  const [tasks, todo, inProgress, completed, upcomingEvents, announcements] = await Promise.all([
    prisma.workTask.findMany({ where: { assigneeId: userId }, orderBy: [{ status: "asc" }, { dueDate: "asc" }, { createdAt: "desc" }], take: 50, select: taskSelect }),
    prisma.workTask.count({ where: { assigneeId: userId, status: "TODO" } }),
    prisma.workTask.count({ where: { assigneeId: userId, status: "IN_PROGRESS" } }),
    prisma.workTask.count({ where: { assigneeId: userId, status: "COMPLETED" } }),
    prisma.event.findMany({ where: { isPublished: true, status: "UPCOMING", eventDate: { gte: new Date() } }, orderBy: { eventDate: "asc" }, take: 5 }),
    prisma.announcement.findMany({ where: { isPublished: true }, orderBy: { publishedAt: "desc" }, take: 5 }),
  ]);
  res.json({ data: { tasks, todo, inProgress, completed, upcomingEvents, announcements } });
});

export const listTeamUsers = asyncHandler(async (_req: Request, res: Response) => {
  const users = await prisma.user.findMany({
    where: { role: { name: { in: ["RECRUITER", "EMPLOYEE"] } } },
    orderBy: { createdAt: "desc" },
    select: { id: true, name: true, email: true, isActive: true, createdAt: true, role: { select: { name: true } } },
  });
  res.json({ data: users });
});

export const createTeamUser = asyncHandler(async (req: Request, res: Response) => {
  const { name, email, password, role } = req.body as { name: string; email: string; password: string; role: "RECRUITER" | "EMPLOYEE" };
  const roleRecord = await prisma.role.upsert({ where: { name: role }, update: {}, create: { name: role } });
  const passwordHash = await bcrypt.hash(password, 12);
  let user;
  try {
    user = await prisma.user.create({
      data: { name, email: email.toLowerCase(), passwordHash, roleId: roleRecord.id },
      select: { id: true, name: true, email: true, isActive: true, createdAt: true, role: { select: { name: true } } },
    });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2002") {
      throw new HttpError(409, "An account already uses this email address.", "EMAIL_IN_USE");
    }
    throw error;
  }
  await writeAudit({ userId: req.user?.id, action: "team-user.create", entity: "user", entityId: user.id, metadata: { role } });
  res.status(201).json({ data: user });
});

export const setTeamUserActive = asyncHandler(async (req: Request, res: Response) => {
  if (req.params.id === req.user?.id) throw new HttpError(400, "You cannot deactivate your own account.", "SELF_DEACTIVATION");
  const user = await prisma.user.findFirst({ where: { id: req.params.id, role: { name: { in: ["RECRUITER", "EMPLOYEE"] } } } });
  if (!user) throw new HttpError(404, "Team account not found.", "NOT_FOUND");
  const { isActive } = req.body as { isActive: boolean };
  const updated = await prisma.user.update({
    where: { id: user.id }, data: { isActive },
    select: { id: true, name: true, email: true, isActive: true, createdAt: true, role: { select: { name: true } } },
  });
  await writeAudit({ userId: req.user?.id, action: "team-user.status", entity: "user", entityId: user.id, metadata: { isActive } });
  res.json({ data: updated });
});

export const listWorkTasks = asyncHandler(async (_req: Request, res: Response) => {
  const tasks = await prisma.workTask.findMany({ orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }], take: 200, select: taskSelect });
  res.json({ data: tasks });
});

export const createWorkTask = asyncHandler(async (req: Request, res: Response) => {
  const body = req.body as { title: string; description?: string; assigneeId: string; dueDate?: string };
  const assignee = await prisma.user.findFirst({ where: { id: body.assigneeId, isActive: true, role: { name: "EMPLOYEE" } }, select: { id: true } });
  if (!assignee) throw new HttpError(400, "Choose an active employee account.", "INVALID_ASSIGNEE");
  const task = await prisma.workTask.create({
    data: {
      title: body.title,
      description: body.description || "",
      assigneeId: assignee.id,
      creatorId: req.user!.id,
      dueDate: body.dueDate ? new Date(body.dueDate) : null,
    },
    select: taskSelect,
  });
  await writeAudit({ userId: req.user?.id, action: "work-task.create", entity: "work_task", entityId: task.id });
  res.status(201).json({ data: task });
});

export const updateOwnWorkTask = asyncHandler(async (req: Request, res: Response) => {
  const task = await prisma.workTask.findFirst({ where: { id: req.params.id, assigneeId: req.user!.id } });
  if (!task) throw new HttpError(404, "Assigned task not found.", "NOT_FOUND");
  const { status } = req.body as { status: "TODO" | "IN_PROGRESS" | "COMPLETED" };
  const updated = await prisma.workTask.update({ where: { id: task.id }, data: { status }, select: taskSelect });
  await writeAudit({ userId: req.user?.id, action: "work-task.status", entity: "work_task", entityId: task.id, metadata: { status } });
  res.json({ data: updated });
});
