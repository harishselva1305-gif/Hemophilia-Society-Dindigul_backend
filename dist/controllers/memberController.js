"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.listMembershipTypes = exports.updateMemberStatus = exports.updateMember = exports.getMember = exports.exportMembers = exports.listMembers = exports.createMember = void 0;
const prisma_1 = require("../lib/prisma");
const audit_1 = require("../utils/audit");
const csv_1 = require("../utils/csv");
const http_1 = require("../utils/http");
const references_1 = require("../utils/references");
const memberInclude = { membershipType: true };
exports.createMember = (0, http_1.asyncHandler)(async (req, res) => {
    const body = req.body;
    const type = await prisma_1.prisma.membershipType.findFirst({ where: { id: body.membershipTypeId, isActive: true } });
    if (!type)
        throw new http_1.HttpError(400, "Choose a valid membership type.", "INVALID_TYPE");
    const member = await prisma_1.prisma.member.create({
        data: {
            referenceNumber: (0, references_1.makeReference)("M"),
            fullName: body.fullName,
            email: body.email.toLowerCase(),
            mobile: body.mobile,
            address: body.address,
            dateOfBirth: body.dateOfBirth ? new Date(body.dateOfBirth) : null,
            membershipTypeId: body.membershipTypeId,
            additionalInfo: body.additionalInfo || null,
            consent: true,
        },
    });
    res.status(201).json({ data: { referenceNumber: member.referenceNumber } });
});
exports.listMembers = (0, http_1.asyncHandler)(async (req, res) => {
    const query = req.query;
    const where = memberWhere(query.search, query.status);
    const [total, members] = await Promise.all([
        prisma_1.prisma.member.count({ where }),
        prisma_1.prisma.member.findMany({
            where,
            include: memberInclude,
            orderBy: { createdAt: "desc" },
            skip: (query.page - 1) * query.pageSize,
            take: query.pageSize,
        }),
    ]);
    res.json({ data: members, meta: { page: query.page, pageSize: query.pageSize, total } });
});
exports.exportMembers = (0, http_1.asyncHandler)(async (req, res) => {
    const query = req.query;
    const members = await prisma_1.prisma.member.findMany({
        where: memberWhere(query.search || "", query.status || ""),
        include: memberInclude,
        orderBy: { createdAt: "desc" },
        take: 5000,
    });
    const csv = (0, csv_1.toCsv)(members.map((member) => ({
        reference: member.referenceNumber,
        name: member.fullName,
        email: member.email,
        mobile: member.mobile,
        address: member.address,
        dateOfBirth: member.dateOfBirth ? member.dateOfBirth.toISOString().slice(0, 10) : "",
        type: member.membershipType.nameEn,
        status: member.status,
        createdAt: member.createdAt.toISOString(),
    })));
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", "attachment; filename=hsd-members.csv");
    res.send(csv);
});
exports.getMember = (0, http_1.asyncHandler)(async (req, res) => {
    const member = await prisma_1.prisma.member.findUnique({ where: { id: req.params.id }, include: memberInclude });
    if (!member)
        throw new http_1.HttpError(404, "Member not found.", "NOT_FOUND");
    res.json({ data: member });
});
exports.updateMember = (0, http_1.asyncHandler)(async (req, res) => {
    const body = req.body;
    const member = await prisma_1.prisma.member.update({
        where: { id: req.params.id },
        data: {
            fullName: body.fullName,
            email: body.email.toLowerCase(),
            mobile: body.mobile,
            address: body.address,
            dateOfBirth: body.dateOfBirth ? new Date(body.dateOfBirth) : null,
            membershipTypeId: body.membershipTypeId,
            additionalInfo: body.additionalInfo || null,
        },
        include: memberInclude,
    });
    await (0, audit_1.writeAudit)({ userId: req.user?.id, action: "member.update", entity: "member", entityId: member.id });
    res.json({ data: member });
});
exports.updateMemberStatus = (0, http_1.asyncHandler)(async (req, res) => {
    const { status } = req.body;
    const member = await prisma_1.prisma.member.update({
        where: { id: req.params.id },
        data: { status },
        include: memberInclude,
    });
    await (0, audit_1.writeAudit)({
        userId: req.user?.id,
        action: "member.status",
        entity: "member",
        entityId: member.id,
        metadata: { status },
    });
    res.json({ data: member });
});
exports.listMembershipTypes = (0, http_1.asyncHandler)(async (_req, res) => {
    const types = await prisma_1.prisma.membershipType.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } });
    res.json({ data: types });
});
function memberWhere(search, status) {
    const where = {};
    if (status === "PENDING" || status === "APPROVED" || status === "REJECTED")
        where.status = status;
    if (search) {
        where.OR = [
            { fullName: { contains: search, mode: "insensitive" } },
            { email: { contains: search, mode: "insensitive" } },
            { mobile: { contains: search } },
            { referenceNumber: { contains: search, mode: "insensitive" } },
        ];
    }
    return where;
}
