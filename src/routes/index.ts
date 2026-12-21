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
  uploadPdf,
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
import { requireRoles } from "../middleware/auth";
import { authLimiter, formLimiter } from "../middleware/rateLimit";
import { upload } from "../middleware/upload";
import { validate } from "../middleware/validate";
import {
  createTeamUser,
  createWorkTask,
  employeeDashboard,
  listTeamUsers,
  listWorkTasks,
  recruiterDashboard,
  setTeamUserActive,
  updateOwnWorkTask,
} from "../controllers/portalController";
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
  teamUserSchema,
  userActiveSchema,
  upiReferenceSchema,
  verifyPaymentSchema,
  workTaskSchema,
  workTaskStatusSchema,
} from "../validators/schemas";

const router = Router();

router.get("/health", (_req, res) => res.json({ data: { ok: true } }));

router.post("/auth/login", authLimiter, validate(loginSchema), login);
router.post("/auth/logout", optionalAuth, logout);
router.get("/auth/me", requireAuth, me);

router.get("/public/bootstrap", bootstrap);
router.get("/membership-types", listMembershipTypes);

router.post("/members", formLimiter, validate(memberCreateSchema), createMember);
router.get("/members/export", requireAuth, requireRoles("ADMIN", "SUPER_ADMIN", "RECRUITER"), exportMembers);
router.get("/members", requireAuth, requireRoles("ADMIN", "SUPER_ADMIN", "RECRUITER"), validate(listQuerySchema), listMembers);
router.get("/members/:id", requireAuth, requireRoles("ADMIN", "SUPER_ADMIN", "RECRUITER"), getMember);
router.put("/members/:id", requireAuth, requireRoles("ADMIN", "SUPER_ADMIN", "RECRUITER"), validate(memberUpdateSchema), updateMember);
router.patch("/members/:id/status", requireAuth, requireRoles("ADMIN", "SUPER_ADMIN", "RECRUITER"), validate(memberStatusSchema), updateMemberStatus);

router.post("/donations", formLimiter, validate(donationCreateSchema), postDonation);
router.get("/donations/export", requireAuth, requireRoles("ADMIN", "SUPER_ADMIN"), exportDonations);
router.get("/donations/:id/status", validate(tokenQuerySchema), getDonationStatus);
router.post("/donations/:id/refresh-status", postRefreshStatus);
router.post("/donations/:id/upi-reference", validate(upiReferenceSchema), postUpiReference);
router.post("/donations/:id/create-payment", postCreatePayment);
router.get("/donations/:id/receipt", validate(tokenQuerySchema), getReceipt);
router.get("/donations", requireAuth, requireRoles("ADMIN", "SUPER_ADMIN"), validate(listQuerySchema), listDonations);
router.get("/donations/:id", requireAuth, requireRoles("ADMIN", "SUPER_ADMIN"), getDonation);
router.patch("/donations/:id/verify", requireAuth, requireRoles("ADMIN", "SUPER_ADMIN"), validate(manualVerifySchema), patchVerify);
router.post("/payments/verify", validate(verifyPaymentSchema), postVerify);

router.get("/events", optionalAuth, listEvents);
router.get("/events/:id", optionalAuth, getEvent);
router.post("/events", requireAuth, requireRoles("ADMIN", "SUPER_ADMIN", "RECRUITER"), validate(eventSchema), saveEvent);
router.put("/events/:id", requireAuth, requireRoles("ADMIN", "SUPER_ADMIN", "RECRUITER"), validate(eventSchema), saveEvent);
router.delete("/events/:id", requireAuth, requireRoles("ADMIN", "SUPER_ADMIN", "RECRUITER"), deleteEvent);

router.get("/gallery", listGallery);
router.post("/gallery/categories", requireAuth, requireRoles("ADMIN", "SUPER_ADMIN"), validate(categorySchema), createCategory);
router.delete("/gallery/categories/:id", requireAuth, requireRoles("ADMIN", "SUPER_ADMIN"), deleteCategory);
router.post("/gallery", requireAuth, requireRoles("ADMIN", "SUPER_ADMIN"), validate(gallerySchema), createGalleryImage);
router.delete("/gallery/:id", requireAuth, requireRoles("ADMIN", "SUPER_ADMIN"), deleteGalleryImage);

router.get("/pages", listPages);
router.get("/pages/:id", getPage);
router.put("/pages/:id", requireAuth, requireRoles("ADMIN", "SUPER_ADMIN"), validate(pageUpdateSchema), updatePage);

router.get("/services", optionalAuth, listServices);
router.post("/services", requireAuth, requireRoles("ADMIN", "SUPER_ADMIN"), validate(serviceSchema), saveService);
router.put("/services/:id", requireAuth, requireRoles("ADMIN", "SUPER_ADMIN"), validate(serviceSchema), saveService);
router.delete("/services/:id", requireAuth, requireRoles("ADMIN", "SUPER_ADMIN"), deleteService);

router.get("/announcements", optionalAuth, listAnnouncements);
router.post("/announcements", requireAuth, requireRoles("ADMIN", "SUPER_ADMIN"), validate(announcementSchema), saveAnnouncement);
router.put("/announcements/:id", requireAuth, requireRoles("ADMIN", "SUPER_ADMIN"), validate(announcementSchema), saveAnnouncement);
router.delete("/announcements/:id", requireAuth, requireRoles("ADMIN", "SUPER_ADMIN"), deleteAnnouncement);

router.post("/contact", formLimiter, validate(contactSchema), createContact);
router.get("/contact", requireAuth, requireRoles("ADMIN", "SUPER_ADMIN"), listContact);
router.patch("/contact/:id/read", requireAuth, requireRoles("ADMIN", "SUPER_ADMIN"), markContactRead);

router.get("/admin/dashboard", requireAuth, requireRoles("ADMIN", "SUPER_ADMIN"), dashboard);
router.get("/admin/settings", requireAuth, requireRoles("ADMIN", "SUPER_ADMIN"), getSettings);
router.put("/admin/settings", requireAuth, requireRoles("ADMIN", "SUPER_ADMIN"), validate(settingsSchema), updateSettings);
router.get("/admin/audit", requireAuth, requireRoles("ADMIN", "SUPER_ADMIN"), listAudit);
router.get("/admin/users", requireAuth, requireRoles("ADMIN", "SUPER_ADMIN"), listTeamUsers);
router.post("/admin/users", requireAuth, requireRoles("ADMIN", "SUPER_ADMIN"), validate(teamUserSchema), createTeamUser);
router.patch("/admin/users/:id/active", requireAuth, requireRoles("ADMIN", "SUPER_ADMIN"), validate(userActiveSchema), setTeamUserActive);
router.get("/admin/tasks", requireAuth, requireRoles("ADMIN", "SUPER_ADMIN"), listWorkTasks);
router.post("/admin/tasks", requireAuth, requireRoles("ADMIN", "SUPER_ADMIN"), validate(workTaskSchema), createWorkTask);
router.get("/recruiter/dashboard", requireAuth, requireRoles("ADMIN", "SUPER_ADMIN", "RECRUITER"), recruiterDashboard);
router.get("/employee/dashboard", requireAuth, requireRoles("EMPLOYEE"), employeeDashboard);
router.patch("/employee/tasks/:id", requireAuth, requireRoles("EMPLOYEE"), validate(workTaskStatusSchema), updateOwnWorkTask);
router.post("/uploads", requireAuth, requireRoles("ADMIN", "SUPER_ADMIN", "RECRUITER"), upload.single("image"), uploadImage);
router.post("/uploads/pdf", requireAuth, requireRoles("ADMIN", "SUPER_ADMIN"), upload.single("file"), uploadPdf);

export default router;
