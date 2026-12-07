"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.writeAudit = writeAudit;
const prisma_1 = require("../lib/prisma");
async function writeAudit(entry) {
    await prisma_1.prisma.auditLog.create({
        data: {
            userId: entry.userId ?? null,
            action: entry.action,
            entity: entry.entity,
            entityId: entry.entityId ?? null,
            metadata: entry.metadata,
        },
    });
}
