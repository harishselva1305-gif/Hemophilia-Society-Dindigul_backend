"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.listAudit = exports.dashboard = exports.uploadPdf = exports.uploadImage = exports.updateSettings = exports.getSettings = exports.markContactRead = exports.listContact = exports.createContact = exports.deleteAnnouncement = exports.saveAnnouncement = exports.listAnnouncements = exports.deleteService = exports.saveService = exports.listServices = exports.updatePage = exports.getPage = exports.listPages = exports.deleteCategory = exports.createCategory = exports.deleteGalleryImage = exports.createGalleryImage = exports.listGallery = exports.deleteEvent = exports.saveEvent = exports.getEvent = exports.listEvents = exports.bootstrap = void 0;
const env_1 = require("../config/env");
const prisma_1 = require("../lib/prisma");
const donationService_1 = require("../services/donationService");
const audit_1 = require("../utils/audit");
const http_1 = require("../utils/http");
const mailer_1 = require("../utils/mailer");
const storage_1 = require("../utils/storage");
exports.bootstrap = (0, http_1.asyncHandler)(async (_req, res) => {
    const [settings, services, events, announcements, gallery, pages, approvedMembers, completedEvents, upcomingEvents, galleryImages] = await Promise.all([
        prisma_1.prisma.adminSetting.findUnique({ where: { id: "default" } }),
        prisma_1.prisma.service.findMany({ where: { isPublished: true }, orderBy: { sortOrder: "asc" } }),
        prisma_1.prisma.event.findMany({
            where: { isPublished: true, status: "UPCOMING" },
            orderBy: { eventDate: "asc" },
            take: 6,
        }),
        prisma_1.prisma.announcement.findMany({ where: { isPublished: true }, orderBy: { publishedAt: "desc" }, take: 4 }),
        prisma_1.prisma.galleryImage.findMany({ include: { category: true }, orderBy: { createdAt: "desc" } }),
        prisma_1.prisma.page.findMany(),
        prisma_1.prisma.member.count({ where: { status: "APPROVED" } }),
        prisma_1.prisma.event.count({ where: { isPublished: true, status: "COMPLETED" } }),
        prisma_1.prisma.event.count({ where: { isPublished: true, status: "UPCOMING" } }),
        prisma_1.prisma.galleryImage.count(),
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
            payments: { razorpay: env_1.razorpayConfigured, manualUpi: Boolean(settings?.upiId) },
        },
    });
});
exports.listEvents = (0, http_1.asyncHandler)(async (req, res) => {
    const manage = req.query.manage === "1";
    if (manage && !req.user)
        throw new http_1.HttpError(401, "Sign in required.", "UNAUTHORIZED");
    if (manage && !["SUPER_ADMIN", "ADMIN", "RECRUITER"].includes(req.user?.role || "")) {
        throw new http_1.HttpError(403, "Your account cannot manage events.", "FORBIDDEN");
    }
    const events = await prisma_1.prisma.event.findMany({
        where: manage ? {} : { isPublished: true },
        orderBy: { eventDate: "desc" },
    });
    res.json({ data: events });
});
exports.getEvent = (0, http_1.asyncHandler)(async (req, res) => {
    const event = await prisma_1.prisma.event.findUnique({ where: { id: req.params.id } });
    const canManage = ["SUPER_ADMIN", "ADMIN", "RECRUITER"].includes(req.user?.role || "");
    if (!event || (!event.isPublished && !canManage))
        throw new http_1.HttpError(404, "Event not found.", "NOT_FOUND");
    res.json({ data: event });
});
exports.saveEvent = (0, http_1.asyncHandler)(async (req, res) => {
    const body = req.body;
    (0, storage_1.assertManagedImageUrl)(body.imageUrl || "");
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
        ? await prisma_1.prisma.event.update({ where: { id: req.params.id }, data })
        : await prisma_1.prisma.event.create({ data });
    await (0, audit_1.writeAudit)({ userId: req.user?.id, action: "event.save", entity: "event", entityId: event.id });
    res.status(req.params.id ? 200 : 201).json({ data: event });
});
exports.deleteEvent = (0, http_1.asyncHandler)(async (req, res) => {
    await prisma_1.prisma.event.delete({ where: { id: req.params.id } });
    await (0, audit_1.writeAudit)({ userId: req.user?.id, action: "event.delete", entity: "event", entityId: req.params.id });
    res.json({ data: { ok: true } });
});
exports.listGallery = (0, http_1.asyncHandler)(async (req, res) => {
    const category = String(req.query.category || "");
    const images = await prisma_1.prisma.galleryImage.findMany({
        where: category ? { category: { slug: category } } : {},
        include: { category: true, event: true },
        orderBy: { createdAt: "desc" },
    });
    const categories = await prisma_1.prisma.galleryCategory.findMany({ orderBy: { sortOrder: "asc" } });
    res.json({ data: { images, categories } });
});
exports.createGalleryImage = (0, http_1.asyncHandler)(async (req, res) => {
    const body = req.body;
    (0, storage_1.assertManagedImageUrl)(body.imageUrl);
    const image = await prisma_1.prisma.galleryImage.create({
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
    await (0, audit_1.writeAudit)({ userId: req.user?.id, action: "gallery.create", entity: "gallery_image", entityId: image.id });
    res.status(201).json({ data: image });
});
exports.deleteGalleryImage = (0, http_1.asyncHandler)(async (req, res) => {
    await prisma_1.prisma.galleryImage.delete({ where: { id: req.params.id } });
    await (0, audit_1.writeAudit)({ userId: req.user?.id, action: "gallery.delete", entity: "gallery_image", entityId: req.params.id });
    res.json({ data: { ok: true } });
});
exports.createCategory = (0, http_1.asyncHandler)(async (req, res) => {
    const body = req.body;
    const category = await prisma_1.prisma.galleryCategory.create({ data: body });
    res.status(201).json({ data: category });
});
exports.deleteCategory = (0, http_1.asyncHandler)(async (req, res) => {
    const count = await prisma_1.prisma.galleryImage.count({ where: { categoryId: req.params.id } });
    if (count > 0)
        throw new http_1.HttpError(409, "Move or delete the photos in this category first.", "CATEGORY_IN_USE");
    await prisma_1.prisma.galleryCategory.delete({ where: { id: req.params.id } });
    res.json({ data: { ok: true } });
});
exports.listPages = (0, http_1.asyncHandler)(async (_req, res) => {
    const pages = await prisma_1.prisma.page.findMany({ orderBy: { slug: "asc" } });
    res.json({ data: pages });
});
exports.getPage = (0, http_1.asyncHandler)(async (req, res) => {
    const page = await prisma_1.prisma.page.findUnique({ where: { slug: req.params.id } });
    let byId = page ?? (await prisma_1.prisma.page.findUnique({ where: { id: req.params.id } }));
    if (!byId && req.params.id === "about") {
        byId = await prisma_1.prisma.page.upsert({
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
    if (!byId)
        throw new http_1.HttpError(404, "Page not found.", "NOT_FOUND");
    res.json({ data: byId });
});
exports.updatePage = (0, http_1.asyncHandler)(async (req, res) => {
    const body = req.body;
    const data = { titleEn: body.titleEn, titleTa: body.titleTa, bodyEn: body.bodyEn, bodyTa: body.bodyTa, extra: body.extra };
    const existing = await prisma_1.prisma.page.findUnique({ where: { id: req.params.id } });
    const page = existing
        ? await prisma_1.prisma.page.update({ where: { id: existing.id }, data })
        : req.params.id === "about"
            ? await prisma_1.prisma.page.upsert({
                where: { slug: "about" },
                update: data,
                create: { slug: "about", ...data },
            })
            : null;
    if (!page)
        throw new http_1.HttpError(404, "Page not found.", "NOT_FOUND");
    await (0, audit_1.writeAudit)({ userId: req.user?.id, action: "page.update", entity: "page", entityId: page.id });
    res.json({ data: page });
});
exports.listServices = (0, http_1.asyncHandler)(async (req, res) => {
    const manage = req.query.manage === "1";
    if (manage && !req.user)
        throw new http_1.HttpError(401, "Sign in required.", "UNAUTHORIZED");
    if (manage && !["SUPER_ADMIN", "ADMIN"].includes(req.user?.role || ""))
        throw new http_1.HttpError(403, "Your account cannot manage website content.", "FORBIDDEN");
    const services = await prisma_1.prisma.service.findMany({
        where: manage ? {} : { isPublished: true },
        orderBy: { sortOrder: "asc" },
    });
    res.json({ data: services });
});
exports.saveService = (0, http_1.asyncHandler)(async (req, res) => {
    const body = req.body;
    const service = req.params.id
        ? await prisma_1.prisma.service.update({ where: { id: req.params.id }, data: body })
        : await prisma_1.prisma.service.create({ data: body });
    await (0, audit_1.writeAudit)({ userId: req.user?.id, action: "service.save", entity: "service", entityId: service.id });
    res.status(req.params.id ? 200 : 201).json({ data: service });
});
exports.deleteService = (0, http_1.asyncHandler)(async (req, res) => {
    await prisma_1.prisma.service.delete({ where: { id: req.params.id } });
    res.json({ data: { ok: true } });
});
exports.listAnnouncements = (0, http_1.asyncHandler)(async (req, res) => {
    const manage = req.query.manage === "1";
    if (manage && !req.user)
        throw new http_1.HttpError(401, "Sign in required.", "UNAUTHORIZED");
    if (manage && !["SUPER_ADMIN", "ADMIN"].includes(req.user?.role || ""))
        throw new http_1.HttpError(403, "Your account cannot manage website content.", "FORBIDDEN");
    const items = await prisma_1.prisma.announcement.findMany({
        where: manage ? {} : { isPublished: true },
        orderBy: { createdAt: "desc" },
    });
    res.json({ data: items });
});
exports.saveAnnouncement = (0, http_1.asyncHandler)(async (req, res) => {
    const body = req.body;
    const data = { ...body, publishedAt: body.isPublished ? new Date() : null };
    const item = req.params.id
        ? await prisma_1.prisma.announcement.update({ where: { id: req.params.id }, data })
        : await prisma_1.prisma.announcement.create({ data });
    res.status(req.params.id ? 200 : 201).json({ data: item });
});
exports.deleteAnnouncement = (0, http_1.asyncHandler)(async (req, res) => {
    await prisma_1.prisma.announcement.delete({ where: { id: req.params.id } });
    res.json({ data: { ok: true } });
});
exports.createContact = (0, http_1.asyncHandler)(async (req, res) => {
    const body = req.body;
    const message = await prisma_1.prisma.contactMessage.create({
        data: {
            name: body.name,
            email: body.email.toLowerCase(),
            mobile: body.mobile || null,
            subject: body.subject,
            message: body.message,
        },
    });
    const settings = await prisma_1.prisma.adminSetting.findUnique({ where: { id: "default" } });
    if (settings?.email) {
        await (0, mailer_1.sendMail)({
            to: settings.email,
            subject: `Website message: ${body.subject}`,
            text: `${body.name} <${body.email}> ${body.mobile || ""}\n\n${body.message}`,
        }).catch((error) => console.error(error));
    }
    res.status(201).json({ data: { id: message.id } });
});
exports.listContact = (0, http_1.asyncHandler)(async (_req, res) => {
    const messages = await prisma_1.prisma.contactMessage.findMany({ orderBy: { createdAt: "desc" }, take: 200 });
    res.json({ data: messages });
});
exports.markContactRead = (0, http_1.asyncHandler)(async (req, res) => {
    const message = await prisma_1.prisma.contactMessage.update({ where: { id: req.params.id }, data: { isRead: true } });
    res.json({ data: message });
});
exports.getSettings = (0, http_1.asyncHandler)(async (_req, res) => {
    const settings = await prisma_1.prisma.adminSetting.findUnique({ where: { id: "default" } });
    res.json({
        data: settings,
        integrations: { razorpay: env_1.razorpayConfigured, email: env_1.emailConfigured, storage: env_1.s3Configured ? "s3" : "local" },
    });
});
exports.updateSettings = (0, http_1.asyncHandler)(async (req, res) => {
    const body = req.body;
    (0, storage_1.assertManagedImageUrl)(String(body.staticQrImageUrl || ""));
    const settings = await prisma_1.prisma.adminSetting.update({ where: { id: "default" }, data: body });
    await (0, audit_1.writeAudit)({ userId: req.user?.id, action: "settings.update", entity: "admin_settings", entityId: "default" });
    res.json({ data: settings });
});
exports.uploadImage = (0, http_1.asyncHandler)(async (req, res) => {
    if (!req.file)
        throw new http_1.HttpError(400, "Choose an image to upload.", "FILE_REQUIRED");
    const url = await (0, storage_1.storeImage)(req.file);
    res.status(201).json({ data: { url } });
});
exports.uploadPdf = (0, http_1.asyncHandler)(async (req, res) => {
    if (!req.file)
        throw new http_1.HttpError(400, "Choose a PDF to upload.", "FILE_REQUIRED");
    const url = await (0, storage_1.storePdf)(req.file);
    res.status(201).json({ data: { url } });
});
exports.dashboard = (0, http_1.asyncHandler)(async (_req, res) => {
    const [members, pendingMembers, donations, successful, pending, upcoming, completedEvents, images, unreadContacts, publishedAnnouncements, recentMembers, recentDonations] = await Promise.all([
        prisma_1.prisma.member.count(),
        prisma_1.prisma.member.count({ where: { status: "PENDING" } }),
        prisma_1.prisma.donation.count(),
        prisma_1.prisma.donation.count({ where: { status: "SUCCESS" } }),
        prisma_1.prisma.donation.count({ where: { status: { in: ["PENDING", "PENDING_VERIFICATION"] } } }),
        prisma_1.prisma.event.count({ where: { isPublished: true, status: "UPCOMING" } }),
        prisma_1.prisma.event.count({ where: { isPublished: true, status: "COMPLETED" } }),
        prisma_1.prisma.galleryImage.count(),
        prisma_1.prisma.contactMessage.count({ where: { isRead: false } }),
        prisma_1.prisma.announcement.count({ where: { isPublished: true } }),
        prisma_1.prisma.member.findMany({ orderBy: { createdAt: "desc" }, take: 5, include: { membershipType: true } }),
        prisma_1.prisma.donation.findMany({ orderBy: { createdAt: "desc" }, take: 5, select: donationService_1.donationListSelect }),
    ]);
    const sum = await prisma_1.prisma.donation.aggregate({ where: { status: "SUCCESS" }, _sum: { amountPaise: true } });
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
exports.listAudit = (0, http_1.asyncHandler)(async (_req, res) => {
    const logs = await prisma_1.prisma.auditLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 100,
        include: { user: { select: { email: true, name: true } } },
    });
    res.json({ data: logs });
});
