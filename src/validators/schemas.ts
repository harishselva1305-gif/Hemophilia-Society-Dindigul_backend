import { z } from "zod";

const paramsId = z.object({ id: z.string().min(1) });
const emptyQuery = z.object({}).passthrough();

const mobile = z
  .string()
  .trim()
  .transform((value) => value.replace(/[\s-]/g, ""))
  .refine((value) => /^[6-9]\d{9}$/.test(value), "Enter a valid 10-digit Indian mobile number.");

const optionalHttps = z
  .string()
  .trim()
  .refine((value) => value === "" || /^https?:\/\/[^\s]+$/i.test(value), "Enter a valid link or leave the field empty.");

export const loginSchema = z.object({
  body: z.object({
    email: z.string().trim().email(),
    password: z.string().min(8).max(200),
  }),
  query: emptyQuery,
  params: z.object({}),
});

export const teamUserSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(120),
    email: z.string().trim().email().max(200),
    password: z.string().min(12).max(200),
    role: z.enum(["RECRUITER", "EMPLOYEE"]),
  }),
  query: emptyQuery,
  params: z.object({}),
});

export const userActiveSchema = z.object({
  body: z.object({ isActive: z.boolean() }),
  query: emptyQuery,
  params: paramsId,
});

export const workTaskSchema = z.object({
  body: z.object({
    title: z.string().trim().min(3).max(160),
    description: z.string().trim().max(2000).optional().default(""),
    assigneeId: z.string().min(1),
    dueDate: z.string().datetime().optional().or(z.literal("")),
  }),
  query: emptyQuery,
  params: z.object({}),
});

export const workTaskStatusSchema = z.object({
  body: z.object({ status: z.enum(["TODO", "IN_PROGRESS", "COMPLETED"]) }),
  query: emptyQuery,
  params: paramsId,
});

export const memberCreateSchema = z.object({
  body: z.object({
    fullName: z.string().trim().min(2).max(120),
    email: z.string().trim().email().max(200),
    mobile,
    address: z.string().trim().min(5).max(500),
    dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
    membershipTypeId: z.string().min(1),
    additionalInfo: z.string().trim().max(1000).optional().or(z.literal("")),
    consent: z.literal(true),
  }),
  query: emptyQuery,
  params: z.object({}),
});

export const memberUpdateSchema = z.object({
  body: z.object({
    fullName: z.string().trim().min(2).max(120),
    email: z.string().trim().email().max(200),
    mobile,
    address: z.string().trim().min(5).max(500),
    dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")).nullable(),
    membershipTypeId: z.string().min(1),
    additionalInfo: z.string().trim().max(1000).optional().or(z.literal("")),
  }),
  query: emptyQuery,
  params: paramsId,
});

export const memberStatusSchema = z.object({
  body: z.object({ status: z.enum(["PENDING", "APPROVED", "REJECTED"]) }),
  query: emptyQuery,
  params: paramsId,
});

export const listQuerySchema = z.object({
  body: z.object({}).optional(),
  query: z.object({
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(20),
    search: z.string().trim().max(120).optional().default(""),
    status: z.string().optional().default(""),
    from: z.string().optional().default(""),
    to: z.string().optional().default(""),
  }),
  params: z.object({}).optional(),
});

export const donationCreateSchema = z.object({
  body: z
    .object({
      amountPaise: z.number().int().min(0).max(100_000_000),
      donorName: z.string().trim().min(2).max(120),
      email: z.string().trim().email().max(200),
      mobile,
      message: z.string().trim().max(1000).optional().or(z.literal("")),
      isAnonymous: z.boolean().default(false),
      paymentMethod: z.enum(["RAZORPAY", "UPI_INTENT", "STATIC_UPI"]),
      upiTransactionRef: z.string().trim().max(80).optional().or(z.literal("")),
    })
    .strict()
    .superRefine((body, context) => {
      if (body.amountPaise === 0 && body.paymentMethod === "STATIC_UPI") return;
      if (body.amountPaise < 1000) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["amountPaise"],
          message: "Donation amount must be at least ₹10.",
        });
      }
    }),
  query: emptyQuery,
  params: z.object({}),
});

export const upiReferenceSchema = z.object({
  body: z.object({
    accessToken: z.string().min(20),
    upiTransactionRef: z.string().trim().min(4).max(80),
    amountPaise: z.number().int().min(1).max(100_000_000).optional(),
  }),
  query: emptyQuery,
  params: paramsId,
});

export const tokenQuerySchema = z.object({
  body: z.object({}).optional(),
  query: z.object({ token: z.string().min(20) }),
  params: paramsId,
});

export const verifyPaymentSchema = z.object({
  body: z.object({
    donationId: z.string().min(1),
    razorpay_order_id: z.string().min(1),
    razorpay_payment_id: z.string().min(1),
    razorpay_signature: z.string().min(1),
  }),
  query: emptyQuery,
  params: z.object({}),
});

export const manualVerifySchema = z.object({
  body: z.object({ action: z.enum(["approve", "reject"]) }),
  query: emptyQuery,
  params: paramsId,
});

export const eventSchema = z.object({
  body: z.object({
    titleEn: z.string().trim().min(2).max(180),
    titleTa: z.string().trim().max(180).optional().or(z.literal("")),
    descriptionEn: z.string().trim().min(2).max(5000),
    descriptionTa: z.string().trim().max(5000).optional().or(z.literal("")),
    locationEn: z.string().trim().min(2).max(180),
    locationTa: z.string().trim().max(180).optional().or(z.literal("")),
    eventDate: z.string().refine((value) => !Number.isNaN(Date.parse(value)), "Enter a valid date."),
    imageUrl: z.string().trim().max(500).optional().or(z.literal("")),
    status: z.enum(["UPCOMING", "COMPLETED"]),
    isPublished: z.boolean(),
  }),
  query: emptyQuery,
  params: z.object({ id: z.string().optional() }).passthrough(),
});

export const gallerySchema = z.object({
  body: z.object({
    categoryId: z.string().min(1),
    eventId: z.string().optional().or(z.literal("")),
    titleEn: z.string().trim().min(2).max(180),
    titleTa: z.string().trim().min(2).max(180),
    descriptionEn: z.string().trim().max(1000).optional().or(z.literal("")),
    descriptionTa: z.string().trim().max(1000).optional().or(z.literal("")),
    imageUrl: z.string().trim().min(1).max(500),
  }),
  query: emptyQuery,
  params: z.object({}),
});

export const categorySchema = z.object({
  body: z.object({
    nameEn: z.string().trim().min(2).max(120),
    nameTa: z.string().trim().min(2).max(120),
    slug: z.string().trim().regex(/^[a-z0-9-]+$/).max(80),
  }),
  query: emptyQuery,
  params: z.object({}),
});

export const serviceSchema = z.object({
  body: z.object({
    slug: z.string().trim().regex(/^[a-z0-9-]+$/).max(80),
    titleEn: z.string().trim().min(2).max(180),
    titleTa: z.string().trim().max(180).optional().or(z.literal("")),
    descriptionEn: z.string().trim().min(2).max(2000),
    descriptionTa: z.string().trim().max(2000).optional().or(z.literal("")),
    icon: z.string().trim().min(2).max(40),
    sortOrder: z.number().int().min(0).max(100),
    isPublished: z.boolean(),
  }),
  query: emptyQuery,
  params: z.object({ id: z.string().optional() }).passthrough(),
});

const teamMember = z.object({
  name: z.string().trim().min(2).max(120),
  roleEn: z.string().trim().min(2).max(120),
  roleTa: z.string().trim().min(2).max(120),
  bioEn: z.string().trim().max(500).default(""),
  bioTa: z.string().trim().max(500).default(""),
});

export const pageUpdateSchema = z.object({
  body: z.object({
    titleEn: z.string().trim().min(2).max(180),
    titleTa: z.string().trim().min(2).max(180),
    bodyEn: z.string().trim().min(2).max(8000),
    bodyTa: z.string().trim().min(2).max(8000),
    extra: z.record(z.string(), z.unknown()).optional(),
  }),
  query: emptyQuery,
  params: paramsId,
});

export const announcementSchema = z.object({
  body: z.object({
    titleEn: z.string().trim().min(2).max(180),
    titleTa: z.string().trim().min(2).max(180),
    bodyEn: z.string().trim().min(2).max(4000),
    bodyTa: z.string().trim().min(2).max(4000),
    isPublished: z.boolean(),
  }),
  query: emptyQuery,
  params: z.object({ id: z.string().optional() }).passthrough(),
});

export const contactSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(120),
    email: z.string().trim().email().max(200),
    mobile: mobile.optional().or(z.literal("")),
    subject: z.string().trim().min(2).max(160),
    message: z.string().trim().min(5).max(2000),
  }),
  query: emptyQuery,
  params: z.object({}),
});

export const settingsSchema = z.object({
  body: z
    .object({
      orgNameEn: z.string().trim().min(2).max(180),
      orgNameTa: z.string().trim().min(2).max(180),
      taglineEn: z.string().trim().min(2).max(180),
      taglineTa: z.string().trim().min(2).max(180),
      phone: z.string().trim().max(40).default(""),
      email: z.string().trim().max(200).default(""),
      addressEn: z.string().trim().max(500),
      addressTa: z.string().trim().max(500),
      mapEmbedUrl: z
        .string()
        .trim()
        .refine(
          (value) => value === "" || /^https:\/\/(www\.)?(google\.com\/maps|maps\.google\.com)\//.test(value),
          "Use a Google Maps embed link.",
        ),
      upiId: z
        .string()
        .trim()
        .max(80)
        .refine((value) => value === "" || /^[\w.\-]{2,}@[a-zA-Z]{2,}$/.test(value), "Enter a valid UPI ID."),
      staticQrImageUrl: z.string().trim().max(500).default(""),
      facebookUrl: optionalHttps,
      instagramUrl: optionalHttps,
      youtubeUrl: optionalHttps,
      twitterUrl: optionalHttps,
    })
    .strict(),
  query: emptyQuery,
  params: z.object({}),
});

export const teamShape = teamMember;
