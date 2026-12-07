import { Router } from "express";
import { login, logout, me } from "../controllers/authController";
import {
  bootstrap,
  createCategory,
  createContact,
  createGalleryImage,
  dashboard,
  deleteAnnouncement,
  deleteCategory,
  deleteEvent,
  deleteGalleryImage,
  deleteService,
  getEvent,
  getPage,
  getSettings,
  listAnnouncements,
  listAudit,
  listContact,
  listEvents,
  listGallery,
  listPages,
  listServices,
  markContactRead,
  saveAnnouncement,
  saveEvent,
  saveService,
  updatePage,
  updateSettings,
  uploadImage,
} from "../controllers/contentController";
import {
  getDonation,
  getDonationStatus,
  getReceipt,
  listDonations,
  exportDonations,
  patchVerify,
  postCreatePayment,
  postDonation,
  postRefreshStatus,
  postUpiReference,
  postVerify,
} from "../controllers/donationController";
import {
  createMember,
  exportMembers,
  getMember,
  listMembers,
  listMembershipTypes,
  updateMember,
  updateMemberStatus,
} from "../controllers/memberController";
import { optionalAuth, requireAuth } from "../middleware/auth";
import { authLimiter, formLimiter } from "../middleware/rateLimit";
import { upload } from "../middleware/upload";
import { validate } from "../middleware/validate";
import {
  announcementSchema,
  categorySchema,
  contactSchema,
  donationCreateSchema,
  eventSchema,
  gallerySchema,
  listQuerySchema,
  loginSchema,
  manualVerifySchema,
  memberCreateSchema,
  memberStatusSchema,
  memberUpdateSchema,
  pageUpdateSchema,
  serviceSchema,
  settingsSchema,
  tokenQuerySchema,
  upiReferenceSchema,
  verifyPaymentSchema,
} from "../validators/schemas";

const router = Router();

router.get("/health", (_req, res) => res.json({ data: { ok: true } }));

router.post("/auth/login", authLimiter, validate(loginSchema), login);
router.post("/auth/logout", optionalAuth, logout);
router.get("/auth/me", requireAuth, me);

router.get("/public/bootstrap", bootstrap);
router.get("/membership-types", listMembershipTypes);

router.post("/members", formLimiter, validate(memberCreateSchema), createMember);
router.get("/members/export", requireAuth, exportMembers);
router.get("/members", requireAuth, validate(listQuerySchema), listMembers);
router.get("/members/:id", requireAuth, getMember);
router.put("/members/:id", requireAuth, validate(memberUpdateSchema), updateMember);
router.patch("/members/:id/status", requireAuth, validate(memberStatusSchema), updateMemberStatus);

router.post("/donations", formLimiter, validate(donationCreateSchema), postDonation);
router.get("/donations/export", requireAuth, exportDonations);
router.get("/donations/:id/status", validate(tokenQuerySchema), getDonationStatus);
router.post("/donations/:id/refresh-status", postRefreshStatus);
router.post("/donations/:id/upi-reference", validate(upiReferenceSchema), postUpiReference);
router.post("/donations/:id/create-payment", postCreatePayment);
router.get("/donations/:id/receipt", validate(tokenQuerySchema), getReceipt);
router.get("/donations", requireAuth, validate(listQuerySchema), listDonations);
router.get("/donations/:id", requireAuth, getDonation);
router.patch("/donations/:id/verify", requireAuth, validate(manualVerifySchema), patchVerify);
router.post("/payments/verify", validate(verifyPaymentSchema), postVerify);

router.get("/events", optionalAuth, listEvents);
router.get("/events/:id", optionalAuth, getEvent);
router.post("/events", requireAuth, validate(eventSchema), saveEvent);
router.put("/events/:id", requireAuth, validate(eventSchema), saveEvent);
router.delete("/events/:id", requireAuth, deleteEvent);

router.get("/gallery", listGallery);
router.post("/gallery/categories", requireAuth, validate(categorySchema), createCategory);
router.delete("/gallery/categories/:id", requireAuth, deleteCategory);
router.post("/gallery", requireAuth, validate(gallerySchema), createGalleryImage);
router.delete("/gallery/:id", requireAuth, deleteGalleryImage);

router.get("/pages", listPages);
router.get("/pages/:id", getPage);
router.put("/pages/:id", requireAuth, validate(pageUpdateSchema), updatePage);

router.get("/services", optionalAuth, listServices);
router.post("/services", requireAuth, validate(serviceSchema), saveService);
router.put("/services/:id", requireAuth, validate(serviceSchema), saveService);
router.delete("/services/:id", requireAuth, deleteService);

router.get("/announcements", optionalAuth, listAnnouncements);
router.post("/announcements", requireAuth, validate(announcementSchema), saveAnnouncement);
router.put("/announcements/:id", requireAuth, validate(announcementSchema), saveAnnouncement);
router.delete("/announcements/:id", requireAuth, deleteAnnouncement);

router.post("/contact", formLimiter, validate(contactSchema), createContact);
router.get("/contact", requireAuth, listContact);
router.patch("/contact/:id/read", requireAuth, markContactRead);

router.get("/admin/dashboard", requireAuth, dashboard);
router.get("/admin/settings", requireAuth, getSettings);
router.put("/admin/settings", requireAuth, validate(settingsSchema), updateSettings);
router.get("/admin/audit", requireAuth, listAudit);
router.post("/uploads", requireAuth, upload.single("image"), uploadImage);

export default router;
