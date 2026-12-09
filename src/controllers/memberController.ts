import type { MembershipStatus, Prisma } from "../generated/prisma/client";
import type { Request, Response } from "express";
import { prisma } from "../lib/prisma";
import { writeAudit } from "../utils/audit";
import { toCsv } from "../utils/csv";
import { asyncHandler, HttpError } from "../utils/http";
import { makeReference } from "../utils/references";

const memberInclude = { membershipType: true } as const;

export const createMember = asyncHandler(async (req: Request, res: Response) => {
  const body = req.body as {
    fullName: string;
    email: string;
    mobile: string;
    address: string;
    dateOfBirth?: string;
    membershipTypeId: string;
    additionalInfo?: string;
    consent: true;
  };
  const type = await prisma.membershipType.findFirst({ where: { id: body.membershipTypeId, isActive: true } });
  if (!type) throw new HttpError(400, "Choose a valid membership type.", "INVALID_TYPE");
  const member = await prisma.member.create({
    data: {
      referenceNumber: makeReference("M"),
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

export const listMembers = asyncHandler(async (req: Request, res: Response) => {
  const query = req.query as unknown as { page: number; pageSize: number; search: string; status: string };
  const where = memberWhere(query.search, query.status);
  const [total, members] = await Promise.all([
    prisma.member.count({ where }),
    prisma.member.findMany({
      where,
      include: memberInclude,
      orderBy: { createdAt: "desc" },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
  ]);
  res.json({ data: members, meta: { page: query.page, pageSize: query.pageSize, total } });
});

export const exportMembers = asyncHandler(async (req: Request, res: Response) => {
  const query = req.query as unknown as { search?: string; status?: string };
  const members = await prisma.member.findMany({
    where: memberWhere(query.search || "", query.status || ""),
    include: memberInclude,
    orderBy: { createdAt: "desc" },
    take: 5000,
  });
  const csv = toCsv(
    members.map((member) => ({
      reference: member.referenceNumber,
      name: member.fullName,
      email: member.email,
      mobile: member.mobile,
      address: member.address,
      dateOfBirth: member.dateOfBirth ? member.dateOfBirth.toISOString().slice(0, 10) : "",
      type: member.membershipType.nameEn,
      status: member.status,
      createdAt: member.createdAt.toISOString(),
    })),
  );
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", "attachment; filename=hsd-members.csv");
  res.send(csv);
});

export const getMember = asyncHandler(async (req: Request, res: Response) => {
  const member = await prisma.member.findUnique({ where: { id: req.params.id }, include: memberInclude });
  if (!member) throw new HttpError(404, "Member not found.", "NOT_FOUND");
  res.json({ data: member });
});

export const updateMember = asyncHandler(async (req: Request, res: Response) => {
  const body = req.body as {
    fullName: string;
    email: string;
    mobile: string;
    address: string;
    dateOfBirth?: string | null;
    membershipTypeId: string;
    additionalInfo?: string;
  };
  const member = await prisma.member.update({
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
  await writeAudit({ userId: req.user?.id, action: "member.update", entity: "member", entityId: member.id });
  res.json({ data: member });
});

export const updateMemberStatus = asyncHandler(async (req: Request, res: Response) => {
  const { status } = req.body as { status: MembershipStatus };
  const member = await prisma.member.update({
    where: { id: req.params.id },
    data: { status },
    include: memberInclude,
  });
  await writeAudit({
    userId: req.user?.id,
    action: "member.status",
    entity: "member",
    entityId: member.id,
    metadata: { status },
  });
  res.json({ data: member });
});

export const listMembershipTypes = asyncHandler(async (_req: Request, res: Response) => {
  const types = await prisma.membershipType.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } });
  res.json({ data: types });
});

function memberWhere(search: string, status: string): Prisma.MemberWhereInput {
  const where: Prisma.MemberWhereInput = {};
  if (status === "PENDING" || status === "APPROVED" || status === "REJECTED") where.status = status;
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
