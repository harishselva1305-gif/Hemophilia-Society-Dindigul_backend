import type { Prisma } from "../generated/prisma/client";
import type { Request, Response } from "express";
import { emailConfigured, razorpayConfigured, s3Configured } from "../config/env";
import { prisma } from "../lib/prisma";
import { donationListSelect } from "../services/donationService";
import { writeAudit } from "../utils/audit";
import { asyncHandler, HttpError } from "../utils/http";
import { sendMail } from "../utils/mailer";
import { assertManagedImageUrl, storeImage, storePdf } from "../utils/storage";

export const bootstrap = asyncHandler(async (_req: Request, res: Response) => {
  const [settings, services, events, announcements, gallery, pages, approvedMembers, completedEvents, upcomingEvents, galleryImages] = await Promise.all([
    prisma.adminSetting.findUnique({ where: { id: "default" } }),
    prisma.service.findMany({ where: { isPublished: true }, orderBy: { sortOrder: "asc" } }),
    prisma.event.findMany({
      where: { isPublished: true, status: "UPCOMING" },
      orderBy: { eventDate: "asc" },
      take: 6,
    }),
    prisma.announcement.findMany({ where: { isPublished: true }, orderBy: { publishedAt: "desc" }, take: 4 }),
    prisma.galleryImage.findMany({ include: { category: true }, orderBy: { createdAt: "desc" } }),
    prisma.page.findMany(),
    prisma.member.count({ where: { status: "APPROVED" } }),
    prisma.event.count({ where: { isPublished: true, status: "COMPLETED" } }),
    prisma.event.count({ where: { isPublished: true, status: "UPCOMING" } }),
    prisma.galleryImage.count(),
  ]);
  res.json({
    data: {
      settings,
      services,
      events,
      announcements,
      gallery,
      pages,
      impact: { approvedMembers, completedEvents, upcomingEvents, galleryImages },
      payments: { razorpay: razorpayConfigured, manualUpi: Boolean(settings?.upiId) },
    },
  });
});

export const listEvents = asyncHandler(async (req: Request, res: Response) => {
  const manage = req.query.manage === "1";
  if (manage && !req.user) throw new HttpError(401, "Sign in required.", "UNAUTHORIZED");
  if (manage && !["SUPER_ADMIN", "ADMIN", "RECRUITER"].includes(req.user?.role || "")) {
    throw new HttpError(403, "Your account cannot manage events.", "FORBIDDEN");
  }
  const events = await prisma.event.findMany({
    where: manage ? {} : { isPublished: true },
    orderBy: { eventDate: "desc" },
  });
  res.json({ data: events });
});

export const getEvent = asyncHandler(async (req: Request, res: Response) => {
  const event = await prisma.event.findUnique({ where: { id: req.params.id } });
  const canManage = ["SUPER_ADMIN", "ADMIN", "RECRUITER"].includes(req.user?.role || "");
  if (!event || (!event.isPublished && !canManage)) throw new HttpError(404, "Event not found.", "NOT_FOUND");
  res.json({ data: event });
});

export const saveEvent = asyncHandler(async (req: Request, res: Response) => {
  const body = req.body as {
    titleEn: string;
    titleTa: string;
    descriptionEn: string;
    descriptionTa: string;
    locationEn: string;
    locationTa: string;
    eventDate: string;
    imageUrl?: string;
    status: "UPCOMING" | "COMPLETED";
    isPublished: boolean;
  };
  assertManagedImageUrl(body.imageUrl || "");
  const data = {
    titleEn: body.titleEn,
    titleTa: body.titleTa || body.titleEn,
    descriptionEn: body.descriptionEn,
    descriptionTa: body.descriptionTa || body.descriptionEn,
    locationEn: body.locationEn,
    locationTa: body.locationTa || body.locationEn,
    eventDate: new Date(body.eventDate),
    imageUrl: body.imageUrl || null,
    status: body.status,
    isPublished: body.isPublished,
  };
  const event = req.params.id
    ? await prisma.event.update({ where: { id: req.params.id }, data })
    : await prisma.event.create({ data });
  await writeAudit({ userId: req.user?.id, action: "event.save", entity: "event", entityId: event.id });
  res.status(req.params.id ? 200 : 201).json({ data: event });
});

export const deleteEvent = asyncHandler(async (req: Request, res: Response) => {
  await prisma.event.delete({ where: { id: req.params.id } });
  await writeAudit({ userId: req.user?.id, action: "event.delete", entity: "event", entityId: req.params.id });
  res.json({ data: { ok: true } });
});

export const listGallery = asyncHandler(async (req: Request, res: Response) => {
  const category = String(req.query.category || "");
  const images = await prisma.galleryImage.findMany({
    where: category ? { category: { slug: category } } : {},
    include: { category: true, event: true },
    orderBy: { createdAt: "desc" },
  });
  const categories = await prisma.galleryCategory.findMany({ orderBy: { sortOrder: "asc" } });
  res.json({ data: { images, categories } });
});

export const createGalleryImage = asyncHandler(async (req: Request, res: Response) => {
  const body = req.body as {
    categoryId: string;
    eventId?: string;
    titleEn: string;
    titleTa: string;
    descriptionEn?: string;
    descriptionTa?: string;
    imageUrl: string;
  };
  assertManagedImageUrl(body.imageUrl);
  const image = await prisma.galleryImage.create({
    data: {
      categoryId: body.categoryId,
      eventId: body.eventId || null,
      titleEn: body.titleEn,
      titleTa: body.titleTa,
      descriptionEn: body.descriptionEn || null,
      descriptionTa: body.descriptionTa || null,
      imageUrl: body.imageUrl,
    },
    include: { category: true },
  });
  await writeAudit({ userId: req.user?.id, action: "gallery.create", entity: "gallery_image", entityId: image.id });
  res.status(201).json({ data: image });
});

export const deleteGalleryImage = asyncHandler(async (req: Request, res: Response) => {
  await prisma.galleryImage.delete({ where: { id: req.params.id } });
  await writeAudit({ userId: req.user?.id, action: "gallery.delete", entity: "gallery_image", entityId: req.params.id });
  res.json({ data: { ok: true } });
});

export const createCategory = asyncHandler(async (req: Request, res: Response) => {
  const body = req.body as { nameEn: string; nameTa: string; slug: string };
  const category = await prisma.galleryCategory.create({ data: body });
  res.status(201).json({ data: category });
});

export const deleteCategory = asyncHandler(async (req: Request, res: Response) => {
  const count = await prisma.galleryImage.count({ where: { categoryId: req.params.id } });
  if (count > 0) throw new HttpError(409, "Move or delete the photos in this category first.", "CATEGORY_IN_USE");
  await prisma.galleryCategory.delete({ where: { id: req.params.id } });
  res.json({ data: { ok: true } });
});

export const listPages = asyncHandler(async (_req: Request, res: Response) => {
  const pages = await prisma.page.findMany({ orderBy: { slug: "asc" } });
  res.json({ data: pages });
});

export const getPage = asyncHandler(async (req: Request, res: Response) => {
  const page = await prisma.page.findUnique({ where: { slug: req.params.id } });
  let byId = page ?? (await prisma.page.findUnique({ where: { id: req.params.id } }));
  if (!byId && req.params.id === "about") {
    byId = await prisma.page.upsert({
      where: { slug: "about" },
      update: {},
      create: {
        slug: "about",
        titleEn: "About Hemophilia Society Dindigul",
        titleTa: "ஹீமோபிலியா சங்கம் திண்டுக்கல் பற்றி",
        bodyEn: "Hemophilia Society Dindigul (HSD) is a registered non-profit organization committed to improving the quality of life of people living with hemophilia and other bleeding disorders. We work to support timely medical care, share reliable information, promote education, and build an understanding community.",
        bodyTa: "ஹீமோபிலியா சங்கம் திண்டுக்கல் (HSD), ஹீமோபிலியா மற்றும் பிற இரத்தப்போக்கு கோளாறுகளுடன் வாழ்பவர்களின் வாழ்க்கைத் தரத்தை மேம்படுத்தும் பதிவு செய்யப்பட்ட இலாப நோக்கமற்ற அமைப்பாகும். சரியான நேரத்தில் மருத்துவ உதவி, நம்பகமான தகவல், கல்வி மற்றும் ஆதரவான சமூகத்தை உருவாக்க நாங்கள் செயல்படுகிறோம்.",
        extra: {},
      },
    });
  }
  if (!byId) throw new HttpError(404, "Page not found.", "NOT_FOUND");
  res.json({ data: byId });
});

export const updatePage = asyncHandler(async (req: Request, res: Response) => {
  const body = req.body as { titleEn: string; titleTa: string; bodyEn: string; bodyTa: string; extra?: Prisma.InputJsonValue };
  const data = { titleEn: body.titleEn, titleTa: body.titleTa, bodyEn: body.bodyEn, bodyTa: body.bodyTa, extra: body.extra };
  const existing = await prisma.page.findUnique({ where: { id: req.params.id } });
  const page = existing
    ? await prisma.page.update({ where: { id: existing.id }, data })
    : req.params.id === "about"
      ? await prisma.page.upsert({
          where: { slug: "about" },
          update: data,
          create: { slug: "about", ...data },
        })
      : null;
  if (!page) throw new HttpError(404, "Page not found.", "NOT_FOUND");
  await writeAudit({ userId: req.user?.id, action: "page.update", entity: "page", entityId: page.id });
  res.json({ data: page });
});

export const listServices = asyncHandler(async (req: Request, res: Response) => {
  const manage = req.query.manage === "1";
  if (manage && !req.user) throw new HttpError(401, "Sign in required.", "UNAUTHORIZED");
  if (manage && !["SUPER_ADMIN", "ADMIN"].includes(req.user?.role || "")) throw new HttpError(403, "Your account cannot manage website content.", "FORBIDDEN");
  const services = await prisma.service.findMany({
    where: manage ? {} : { isPublished: true },
    orderBy: { sortOrder: "asc" },
  });
  res.json({ data: services });
});

export const saveService = asyncHandler(async (req: Request, res: Response) => {
  const body = req.body as {
    slug: string;
    titleEn: string;
    titleTa: string;
    descriptionEn: string;
    descriptionTa: string;
    icon: string;
    sortOrder: number;
    isPublished: boolean;
  };
  const service = req.params.id
    ? await prisma.service.update({ where: { id: req.params.id }, data: body })
    : await prisma.service.create({ data: body });
  await writeAudit({ userId: req.user?.id, action: "service.save", entity: "service", entityId: service.id });
  res.status(req.params.id ? 200 : 201).json({ data: service });
});

export const deleteService = asyncHandler(async (req: Request, res: Response) => {
  await prisma.service.delete({ where: { id: req.params.id } });
  res.json({ data: { ok: true } });
});

export const listAnnouncements = asyncHandler(async (req: Request, res: Response) => {
  const manage = req.query.manage === "1";
  if (manage && !req.user) throw new HttpError(401, "Sign in required.", "UNAUTHORIZED");
  if (manage && !["SUPER_ADMIN", "ADMIN"].includes(req.user?.role || "")) throw new HttpError(403, "Your account cannot manage website content.", "FORBIDDEN");
  const items = await prisma.announcement.findMany({
    where: manage ? {} : { isPublished: true },
    orderBy: { createdAt: "desc" },
  });
  res.json({ data: items });
});

export const saveAnnouncement = asyncHandler(async (req: Request, res: Response) => {
  const body = req.body as { titleEn: string; titleTa: string; bodyEn: string; bodyTa: string; isPublished: boolean };
  const data = { ...body, publishedAt: body.isPublished ? new Date() : null };
  const item = req.params.id
    ? await prisma.announcement.update({ where: { id: req.params.id }, data })
    : await prisma.announcement.create({ data });
  res.status(req.params.id ? 200 : 201).json({ data: item });
});

export const deleteAnnouncement = asyncHandler(async (req: Request, res: Response) => {
  await prisma.announcement.delete({ where: { id: req.params.id } });
  res.json({ data: { ok: true } });
});

export const createContact = asyncHandler(async (req: Request, res: Response) => {
  const body = req.body as { name: string; email: string; mobile?: string; subject: string; message: string };
  const message = await prisma.contactMessage.create({
    data: {
      name: body.name,
      email: body.email.toLowerCase(),
      mobile: body.mobile || null,
      subject: body.subject,
      message: body.message,
    },
  });
  const settings = await prisma.adminSetting.findUnique({ where: { id: "default" } });
  if (settings?.email) {
    await sendMail({
      to: settings.email,
      subject: `Website message: ${body.subject}`,
      text: `${body.name} <${body.email}> ${body.mobile || ""}\n\n${body.message}`,
    }).catch((error) => console.error(error));
  }
  res.status(201).json({ data: { id: message.id } });
});

export const listContact = asyncHandler(async (_req: Request, res: Response) => {
  const messages = await prisma.contactMessage.findMany({ orderBy: { createdAt: "desc" }, take: 200 });
  res.json({ data: messages });
});

export const markContactRead = asyncHandler(async (req: Request, res: Response) => {
  const message = await prisma.contactMessage.update({ where: { id: req.params.id }, data: { isRead: true } });
  res.json({ data: message });
});

export const getSettings = asyncHandler(async (_req: Request, res: Response) => {
  const settings = await prisma.adminSetting.findUnique({ where: { id: "default" } });
  res.json({
    data: settings,
    integrations: { razorpay: razorpayConfigured, email: emailConfigured, storage: s3Configured ? "s3" : "local" },
  });
});

export const updateSettings = asyncHandler(async (req: Request, res: Response) => {
  const body = req.body as Prisma.AdminSettingUpdateInput;
  assertManagedImageUrl(String(body.staticQrImageUrl || ""));
  const settings = await prisma.adminSetting.update({ where: { id: "default" }, data: body });
  await writeAudit({ userId: req.user?.id, action: "settings.update", entity: "admin_settings", entityId: "default" });
  res.json({ data: settings });
});

export const uploadImage = asyncHandler(async (req: Request, res: Response) => {
  if (!req.file) throw new HttpError(400, "Choose an image to upload.", "FILE_REQUIRED");
  const url = await storeImage(req.file);
  res.status(201).json({ data: { url } });
});

export const uploadPdf = asyncHandler(async (req: Request, res: Response) => {
  if (!req.file) throw new HttpError(400, "Choose a PDF to upload.", "FILE_REQUIRED");
  const url = await storePdf(req.file);
  res.status(201).json({ data: { url } });
});

export const dashboard = asyncHandler(async (_req: Request, res: Response) => {
  const [members, pendingMembers, donations, successful, pending, upcoming, completedEvents, images, unreadContacts, publishedAnnouncements, recentMembers, recentDonations] = await Promise.all([
    prisma.member.count(),
    prisma.member.count({ where: { status: "PENDING" } }),
    prisma.donation.count(),
    prisma.donation.count({ where: { status: "SUCCESS" } }),
    prisma.donation.count({ where: { status: { in: ["PENDING", "PENDING_VERIFICATION"] } } }),
    prisma.event.count({ where: { isPublished: true, status: "UPCOMING" } }),
    prisma.event.count({ where: { isPublished: true, status: "COMPLETED" } }),
    prisma.galleryImage.count(),
    prisma.contactMessage.count({ where: { isRead: false } }),
    prisma.announcement.count({ where: { isPublished: true } }),
    prisma.member.findMany({ orderBy: { createdAt: "desc" }, take: 5, include: { membershipType: true } }),
    prisma.donation.findMany({ orderBy: { createdAt: "desc" }, take: 5, select: donationListSelect }),
  ]);
  const sum = await prisma.donation.aggregate({ where: { status: "SUCCESS" }, _sum: { amountPaise: true } });
  res.json({
    data: {
      totalMembers: members,
      pendingMembers,
      totalDonations: donations,
      successfulDonations: successful,
      pendingDonations: pending,
      upcomingEvents: upcoming,
      completedEvents,
      galleryImages: images,
      unreadContacts,
      publishedAnnouncements,
      raisedPaise: sum._sum.amountPaise || 0,
      recentMembers,
      recentDonations,
    },
  });
});

export const listAudit = asyncHandler(async (_req: Request, res: Response) => {
  const logs = await prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { user: { select: { email: true, name: true } } },
  });
  res.json({ data: logs });
});
