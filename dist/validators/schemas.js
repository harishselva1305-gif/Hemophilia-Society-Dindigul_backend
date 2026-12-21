"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.teamShape = exports.settingsSchema = exports.contactSchema = exports.announcementSchema = exports.pageUpdateSchema = exports.serviceSchema = exports.categorySchema = exports.gallerySchema = exports.eventSchema = exports.manualVerifySchema = exports.verifyPaymentSchema = exports.tokenQuerySchema = exports.upiReferenceSchema = exports.donationCreateSchema = exports.listQuerySchema = exports.memberStatusSchema = exports.memberUpdateSchema = exports.memberCreateSchema = exports.workTaskStatusSchema = exports.workTaskSchema = exports.userActiveSchema = exports.teamUserSchema = exports.loginSchema = void 0;
const zod_1 = require("zod");
const paramsId = zod_1.z.object({ id: zod_1.z.string().min(1) });
const emptyQuery = zod_1.z.object({}).passthrough();
const mobile = zod_1.z
    .string()
    .trim()
    .transform((value) => value.replace(/[\s-]/g, ""))
    .refine((value) => /^[6-9]\d{9}$/.test(value), "Enter a valid 10-digit Indian mobile number.");
const optionalHttps = zod_1.z
    .string()
    .trim()
    .refine((value) => value === "" || /^https?:\/\/[^\s]+$/i.test(value), "Enter a valid link or leave the field empty.");
exports.loginSchema = zod_1.z.object({
    body: zod_1.z.object({
        email: zod_1.z.string().trim().email(),
        password: zod_1.z.string().min(8).max(200),
    }),
    query: emptyQuery,
    params: zod_1.z.object({}),
});
exports.teamUserSchema = zod_1.z.object({
    body: zod_1.z.object({
        name: zod_1.z.string().trim().min(2).max(120),
        email: zod_1.z.string().trim().email().max(200),
        password: zod_1.z.string().min(12).max(200),
        role: zod_1.z.enum(["RECRUITER", "EMPLOYEE"]),
    }),
    query: emptyQuery,
    params: zod_1.z.object({}),
});
exports.userActiveSchema = zod_1.z.object({
    body: zod_1.z.object({ isActive: zod_1.z.boolean() }),
    query: emptyQuery,
    params: paramsId,
});
exports.workTaskSchema = zod_1.z.object({
    body: zod_1.z.object({
        title: zod_1.z.string().trim().min(3).max(160),
        description: zod_1.z.string().trim().max(2000).optional().default(""),
        assigneeId: zod_1.z.string().min(1),
        dueDate: zod_1.z.string().datetime().optional().or(zod_1.z.literal("")),
    }),
    query: emptyQuery,
    params: zod_1.z.object({}),
});
exports.workTaskStatusSchema = zod_1.z.object({
    body: zod_1.z.object({ status: zod_1.z.enum(["TODO", "IN_PROGRESS", "COMPLETED"]) }),
    query: emptyQuery,
    params: paramsId,
});
exports.memberCreateSchema = zod_1.z.object({
    body: zod_1.z.object({
        fullName: zod_1.z.string().trim().min(2).max(120),
        email: zod_1.z.string().trim().email().max(200),
        mobile,
        address: zod_1.z.string().trim().min(5).max(500),
        dateOfBirth: zod_1.z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(zod_1.z.literal("")),
        membershipTypeId: zod_1.z.string().min(1),
        additionalInfo: zod_1.z.string().trim().max(1000).optional().or(zod_1.z.literal("")),
        consent: zod_1.z.literal(true),
    }),
    query: emptyQuery,
    params: zod_1.z.object({}),
});
exports.memberUpdateSchema = zod_1.z.object({
    body: zod_1.z.object({
        fullName: zod_1.z.string().trim().min(2).max(120),
        email: zod_1.z.string().trim().email().max(200),
        mobile,
        address: zod_1.z.string().trim().min(5).max(500),
        dateOfBirth: zod_1.z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(zod_1.z.literal("")).nullable(),
        membershipTypeId: zod_1.z.string().min(1),
        additionalInfo: zod_1.z.string().trim().max(1000).optional().or(zod_1.z.literal("")),
    }),
    query: emptyQuery,
    params: paramsId,
});
exports.memberStatusSchema = zod_1.z.object({
    body: zod_1.z.object({ status: zod_1.z.enum(["PENDING", "APPROVED", "REJECTED"]) }),
    query: emptyQuery,
    params: paramsId,
});
exports.listQuerySchema = zod_1.z.object({
    body: zod_1.z.object({}).optional(),
    query: zod_1.z.object({
        page: zod_1.z.coerce.number().int().min(1).default(1),
        pageSize: zod_1.z.coerce.number().int().min(1).max(100).default(20),
        search: zod_1.z.string().trim().max(120).optional().default(""),
        status: zod_1.z.string().optional().default(""),
        from: zod_1.z.string().optional().default(""),
        to: zod_1.z.string().optional().default(""),
    }),
    params: zod_1.z.object({}).optional(),
});
exports.donationCreateSchema = zod_1.z.object({
    body: zod_1.z
        .object({
        amountPaise: zod_1.z.number().int().min(0).max(100_000_000),
        donorName: zod_1.z.string().trim().min(2).max(120),
        email: zod_1.z.string().trim().email().max(200),
        mobile,
        message: zod_1.z.string().trim().max(1000).optional().or(zod_1.z.literal("")),
        isAnonymous: zod_1.z.boolean().default(false),
        paymentMethod: zod_1.z.enum(["RAZORPAY", "UPI_INTENT", "STATIC_UPI"]),
        upiTransactionRef: zod_1.z.string().trim().max(80).optional().or(zod_1.z.literal("")),
    })
        .strict()
        .superRefine((body, context) => {
        if (body.amountPaise === 0 && body.paymentMethod === "STATIC_UPI")
            return;
        if (body.amountPaise < 1000) {
            context.addIssue({
                code: zod_1.z.ZodIssueCode.custom,
                path: ["amountPaise"],
                message: "Donation amount must be at least ₹10.",
            });
        }
    }),
    query: emptyQuery,
    params: zod_1.z.object({}),
});
exports.upiReferenceSchema = zod_1.z.object({
    body: zod_1.z.object({
        accessToken: zod_1.z.string().min(20),
        upiTransactionRef: zod_1.z.string().trim().min(4).max(80),
        amountPaise: zod_1.z.number().int().min(1).max(100_000_000).optional(),
    }),
    query: emptyQuery,
    params: paramsId,
});
exports.tokenQuerySchema = zod_1.z.object({
    body: zod_1.z.object({}).optional(),
    query: zod_1.z.object({ token: zod_1.z.string().min(20) }),
    params: paramsId,
});
exports.verifyPaymentSchema = zod_1.z.object({
    body: zod_1.z.object({
        donationId: zod_1.z.string().min(1),
        razorpay_order_id: zod_1.z.string().min(1),
        razorpay_payment_id: zod_1.z.string().min(1),
        razorpay_signature: zod_1.z.string().min(1),
    }),
    query: emptyQuery,
    params: zod_1.z.object({}),
});
exports.manualVerifySchema = zod_1.z.object({
    body: zod_1.z.object({ action: zod_1.z.enum(["approve", "reject"]) }),
    query: emptyQuery,
    params: paramsId,
});
exports.eventSchema = zod_1.z.object({
    body: zod_1.z.object({
        titleEn: zod_1.z.string().trim().min(2).max(180),
        titleTa: zod_1.z.string().trim().max(180).optional().or(zod_1.z.literal("")),
        descriptionEn: zod_1.z.string().trim().min(2).max(5000),
        descriptionTa: zod_1.z.string().trim().max(5000).optional().or(zod_1.z.literal("")),
        locationEn: zod_1.z.string().trim().min(2).max(180),
        locationTa: zod_1.z.string().trim().max(180).optional().or(zod_1.z.literal("")),
        eventDate: zod_1.z.string().refine((value) => !Number.isNaN(Date.parse(value)), "Enter a valid date."),
        imageUrl: zod_1.z.string().trim().max(500).optional().or(zod_1.z.literal("")),
        status: zod_1.z.enum(["UPCOMING", "COMPLETED"]),
        isPublished: zod_1.z.boolean(),
    }),
    query: emptyQuery,
    params: zod_1.z.object({ id: zod_1.z.string().optional() }).passthrough(),
});
exports.gallerySchema = zod_1.z.object({
    body: zod_1.z.object({
        categoryId: zod_1.z.string().min(1),
        eventId: zod_1.z.string().optional().or(zod_1.z.literal("")),
        titleEn: zod_1.z.string().trim().min(2).max(180),
        titleTa: zod_1.z.string().trim().min(2).max(180),
        descriptionEn: zod_1.z.string().trim().max(1000).optional().or(zod_1.z.literal("")),
        descriptionTa: zod_1.z.string().trim().max(1000).optional().or(zod_1.z.literal("")),
        imageUrl: zod_1.z.string().trim().min(1).max(500),
    }),
    query: emptyQuery,
    params: zod_1.z.object({}),
});
exports.categorySchema = zod_1.z.object({
    body: zod_1.z.object({
        nameEn: zod_1.z.string().trim().min(2).max(120),
        nameTa: zod_1.z.string().trim().min(2).max(120),
        slug: zod_1.z.string().trim().regex(/^[a-z0-9-]+$/).max(80),
    }),
    query: emptyQuery,
    params: zod_1.z.object({}),
});
exports.serviceSchema = zod_1.z.object({
    body: zod_1.z.object({
        slug: zod_1.z.string().trim().regex(/^[a-z0-9-]+$/).max(80),
        titleEn: zod_1.z.string().trim().min(2).max(180),
        titleTa: zod_1.z.string().trim().max(180).optional().or(zod_1.z.literal("")),
        descriptionEn: zod_1.z.string().trim().min(2).max(2000),
        descriptionTa: zod_1.z.string().trim().max(2000).optional().or(zod_1.z.literal("")),
        icon: zod_1.z.string().trim().min(2).max(40),
        sortOrder: zod_1.z.number().int().min(0).max(100),
        isPublished: zod_1.z.boolean(),
    }),
    query: emptyQuery,
    params: zod_1.z.object({ id: zod_1.z.string().optional() }).passthrough(),
});
const teamMember = zod_1.z.object({
    name: zod_1.z.string().trim().min(2).max(120),
    roleEn: zod_1.z.string().trim().min(2).max(120),
    roleTa: zod_1.z.string().trim().min(2).max(120),
    bioEn: zod_1.z.string().trim().max(500).default(""),
    bioTa: zod_1.z.string().trim().max(500).default(""),
});
exports.pageUpdateSchema = zod_1.z.object({
    body: zod_1.z.object({
        titleEn: zod_1.z.string().trim().min(2).max(180),
        titleTa: zod_1.z.string().trim().min(2).max(180),
        bodyEn: zod_1.z.string().trim().min(2).max(8000),
        bodyTa: zod_1.z.string().trim().min(2).max(8000),
        extra: zod_1.z.record(zod_1.z.string(), zod_1.z.unknown()).optional(),
    }),
    query: emptyQuery,
    params: paramsId,
});
exports.announcementSchema = zod_1.z.object({
    body: zod_1.z.object({
        titleEn: zod_1.z.string().trim().min(2).max(180),
        titleTa: zod_1.z.string().trim().min(2).max(180),
        bodyEn: zod_1.z.string().trim().min(2).max(4000),
        bodyTa: zod_1.z.string().trim().min(2).max(4000),
        isPublished: zod_1.z.boolean(),
    }),
    query: emptyQuery,
    params: zod_1.z.object({ id: zod_1.z.string().optional() }).passthrough(),
});
exports.contactSchema = zod_1.z.object({
    body: zod_1.z.object({
        name: zod_1.z.string().trim().min(2).max(120),
        email: zod_1.z.string().trim().email().max(200),
        mobile: mobile.optional().or(zod_1.z.literal("")),
        subject: zod_1.z.string().trim().min(2).max(160),
        message: zod_1.z.string().trim().min(5).max(2000),
    }),
    query: emptyQuery,
    params: zod_1.z.object({}),
});
exports.settingsSchema = zod_1.z.object({
    body: zod_1.z
        .object({
        orgNameEn: zod_1.z.string().trim().min(2).max(180),
        orgNameTa: zod_1.z.string().trim().min(2).max(180),
        taglineEn: zod_1.z.string().trim().min(2).max(180),
        taglineTa: zod_1.z.string().trim().min(2).max(180),
        phone: zod_1.z.string().trim().max(40).default(""),
        email: zod_1.z.string().trim().max(200).default(""),
        addressEn: zod_1.z.string().trim().max(500),
        addressTa: zod_1.z.string().trim().max(500),
        mapEmbedUrl: zod_1.z
            .string()
            .trim()
            .refine((value) => value === "" || /^https:\/\/(www\.)?(google\.com\/maps|maps\.google\.com)\//.test(value), "Use a Google Maps embed link."),
        upiId: zod_1.z
            .string()
            .trim()
            .max(80)
            .refine((value) => value === "" || /^[\w.\-]{2,}@[a-zA-Z]{2,}$/.test(value), "Enter a valid UPI ID."),
        staticQrImageUrl: zod_1.z.string().trim().max(500).default(""),
        facebookUrl: optionalHttps,
        instagramUrl: optionalHttps,
        youtubeUrl: optionalHttps,
        twitterUrl: optionalHttps,
    })
        .strict(),
    query: emptyQuery,
    params: zod_1.z.object({}),
});
exports.teamShape = teamMember;
