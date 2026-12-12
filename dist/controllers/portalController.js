"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateOwnWorkTask = exports.createWorkTask = exports.listWorkTasks = exports.setTeamUserActive = exports.createTeamUser = exports.listTeamUsers = exports.employeeDashboard = exports.recruiterDashboard = void 0;
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const prisma_1 = require("../lib/prisma");
const audit_1 = require("../utils/audit");
const http_1 = require("../utils/http");
const taskSelect = {
    id: true,
    title: true,
    description: true,
    status: true,
    dueDate: true,
    createdAt: true,
    assignee: { select: { id: true, name: true, email: true, role: { select: { name: true } } } },
    creator: { select: { id: true, name: true } },
};
exports.recruiterDashboard = (0, http_1.asyncHandler)(async (_req, res) => {
    const [totalMembers, pendingMembers, approvedMembers, upcomingEvents, recentApplications] = await Promise.all([
        prisma_1.prisma.member.count(),
        prisma_1.prisma.member.count({ where: { status: "PENDING" } }),
        prisma_1.prisma.member.count({ where: { status: "APPROVED" } }),
        prisma_1.prisma.event.count({ where: { isPublished: true, status: "UPCOMING" } }),
        prisma_1.prisma.member.findMany({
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
exports.employeeDashboard = (0, http_1.asyncHandler)(async (req, res) => {
    const userId = req.user.id;
    const [tasks, todo, inProgress, completed, upcomingEvents, announcements] = await Promise.all([
        prisma_1.prisma.workTask.findMany({ where: { assigneeId: userId }, orderBy: [{ status: "asc" }, { dueDate: "asc" }, { createdAt: "desc" }], take: 50, select: taskSelect }),
        prisma_1.prisma.workTask.count({ where: { assigneeId: userId, status: "TODO" } }),
        prisma_1.prisma.workTask.count({ where: { assigneeId: userId, status: "IN_PROGRESS" } }),
        prisma_1.prisma.workTask.count({ where: { assigneeId: userId, status: "COMPLETED" } }),
        prisma_1.prisma.event.findMany({ where: { isPublished: true, status: "UPCOMING", eventDate: { gte: new Date() } }, orderBy: { eventDate: "asc" }, take: 5 }),
        prisma_1.prisma.announcement.findMany({ where: { isPublished: true }, orderBy: { publishedAt: "desc" }, take: 5 }),
    ]);
    res.json({ data: { tasks, todo, inProgress, completed, upcomingEvents, announcements } });
});
exports.listTeamUsers = (0, http_1.asyncHandler)(async (_req, res) => {
    const users = await prisma_1.prisma.user.findMany({
        where: { role: { name: { in: ["RECRUITER", "EMPLOYEE"] } } },
        orderBy: { createdAt: "desc" },
        select: { id: true, name: true, email: true, isActive: true, createdAt: true, role: { select: { name: true } } },
    });
    res.json({ data: users });
});
exports.createTeamUser = (0, http_1.asyncHandler)(async (req, res) => {
    const { name, email, password, role } = req.body;
    const roleRecord = await prisma_1.prisma.role.upsert({ where: { name: role }, update: {}, create: { name: role } });
    const passwordHash = await bcryptjs_1.default.hash(password, 12);
    let user;
    try {
        user = await prisma_1.prisma.user.create({
            data: { name, email: email.toLowerCase(), passwordHash, roleId: roleRecord.id },
            select: { id: true, name: true, email: true, isActive: true, createdAt: true, role: { select: { name: true } } },
        });
    }
    catch (error) {
        if (error && typeof error === "object" && "code" in error && error.code === "P2002") {
            throw new http_1.HttpError(409, "An account already uses this email address.", "EMAIL_IN_USE");
        }
        throw error;
    }
    await (0, audit_1.writeAudit)({ userId: req.user?.id, action: "team-user.create", entity: "user", entityId: user.id, metadata: { role } });
    res.status(201).json({ data: user });
});
exports.setTeamUserActive = (0, http_1.asyncHandler)(async (req, res) => {
    if (req.params.id === req.user?.id)
        throw new http_1.HttpError(400, "You cannot deactivate your own account.", "SELF_DEACTIVATION");
    const user = await prisma_1.prisma.user.findFirst({ where: { id: req.params.id, role: { name: { in: ["RECRUITER", "EMPLOYEE"] } } } });
    if (!user)
        throw new http_1.HttpError(404, "Team account not found.", "NOT_FOUND");
    const { isActive } = req.body;
    const updated = await prisma_1.prisma.user.update({
        where: { id: user.id }, data: { isActive },
        select: { id: true, name: true, email: true, isActive: true, createdAt: true, role: { select: { name: true } } },
    });
    await (0, audit_1.writeAudit)({ userId: req.user?.id, action: "team-user.status", entity: "user", entityId: user.id, metadata: { isActive } });
    res.json({ data: updated });
});
exports.listWorkTasks = (0, http_1.asyncHandler)(async (_req, res) => {
    const tasks = await prisma_1.prisma.workTask.findMany({ orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }], take: 200, select: taskSelect });
    res.json({ data: tasks });
});
exports.createWorkTask = (0, http_1.asyncHandler)(async (req, res) => {
    const body = req.body;
    const assignee = await prisma_1.prisma.user.findFirst({ where: { id: body.assigneeId, isActive: true, role: { name: "EMPLOYEE" } }, select: { id: true } });
    if (!assignee)
        throw new http_1.HttpError(400, "Choose an active employee account.", "INVALID_ASSIGNEE");
    const task = await prisma_1.prisma.workTask.create({
        data: {
            title: body.title,
            description: body.description || "",
            assigneeId: assignee.id,
            creatorId: req.user.id,
            dueDate: body.dueDate ? new Date(body.dueDate) : null,
        },
        select: taskSelect,
    });
    await (0, audit_1.writeAudit)({ userId: req.user?.id, action: "work-task.create", entity: "work_task", entityId: task.id });
    res.status(201).json({ data: task });
});
exports.updateOwnWorkTask = (0, http_1.asyncHandler)(async (req, res) => {
    const task = await prisma_1.prisma.workTask.findFirst({ where: { id: req.params.id, assigneeId: req.user.id } });
    if (!task)
        throw new http_1.HttpError(404, "Assigned task not found.", "NOT_FOUND");
    const { status } = req.body;
    const updated = await prisma_1.prisma.workTask.update({ where: { id: task.id }, data: { status }, select: taskSelect });
    await (0, audit_1.writeAudit)({ userId: req.user?.id, action: "work-task.status", entity: "work_task", entityId: task.id, metadata: { status } });
    res.json({ data: updated });
});
