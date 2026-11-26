import { Router, type RequestHandler } from "express";
import { z } from "zod";
import {
  complaintCategorySchema,
  attachmentDownloadResponseSchema,
  attachmentConfirmResponseSchema,
  attachmentUploadResponseSchema,
  complaintDetailResponseSchema,
  ccmQueueResponseSchema,
  ccmMergeCandidatesResponseSchema,
  ccmRoutedMetadataResponseSchema,
  ccmTriageResponseSchema,
  mergeComplaintResponseSchema,
  complaintIdentityResponseSchema,
  complaintListQuerySchema,
  complaintListResponseSchema,
  dashboardSummaryResponseSchema,
  mergedComplaintSummaryResponseSchema,
  componentResolversResponseSchema,
  MOCK_USER_ROLE,
  selectableComponentsResponseSchema,
} from "@cmp3/shared";
import { requireAuthenticated, requireSystemRole } from "../middleware/auth.js";
import { requireCsrfToken } from "../middleware/csrf.js";
import { AppError } from "../middleware/errors.js";
import { confirmAttachmentUpload, requestAttachmentUpload } from "../services/attachments.js";
import { getAttachmentDownload, getComplaintDetail, getComplaintIdentity, getDashboardSummary, getMergedComplaintSummary, listComplaints } from "../services/complaintReads.js";
import { getComponentResolvers, getSelectableComponents, submitComplaint } from "../services/submission.js";
import { addComplaintRemark, applyComplaintTransition } from "../services/transitions.js";
import { delegateComplaint, escalateComplaint, forwardComplaint, getOwnershipOptions, mergeComplaint, reassignComplaintTask, shareComplaint } from "../services/ownership.js";
import { getCcmMergeCandidates, getCcmQueue, getCcmRoutedMetadata, setCcmPriority } from "../services/ccm.js";
import type { SessionUser } from "../types/auth.js";

export const complaintsRouter = Router();

const attachmentParamsSchema = z.object({ id: z.string().uuid() }).strict();
const resolverParamsSchema = z.object({ id: z.string().uuid() }).strict();
const categoryQuerySchema = z.object({ category: complaintCategorySchema }).strict();
const complaintParamsSchema = z.object({ trackingId: z.string().trim().min(1).max(40) }).strict();
const complaintAttachmentParamsSchema = complaintParamsSchema.extend({ attachmentId: z.string().uuid() }).strict();
const complaintTaskParamsSchema = complaintParamsSchema.extend({ taskId: z.string().uuid() }).strict();

function student(request: Express.Request): SessionUser {
  if (!request.user || request.user.systemRole !== "user" || request.user.viewRole !== MOCK_USER_ROLE.STUDENT) {
    throw new AppError(403, "FORBIDDEN", "Only students can submit complaints");
  }
  return request.user;
}

function authenticatedUser(request: Express.Request): SessionUser {
  if (!request.user) throw new AppError(401, "UNAUTHENTICATED", "Authentication required");
  return request.user;
}

const denyAdminComplaintContent: RequestHandler = (request, _response, next) => {
  if (request.user?.systemRole === "admin") {
    next(new AppError(403, "FORBIDDEN", "Admins cannot access complaint content"));
    return;
  }
  next();
};

complaintsRouter.use(requireAuthenticated);

complaintsRouter.get("/ccm/queue", requireSystemRole("ccm"), async (request, response) => {
  response.json({ data: ccmQueueResponseSchema.parse(await getCcmQueue(authenticatedUser(request))) });
});

complaintsRouter.get("/ccm/queue/:trackingId/merge-candidates", requireSystemRole("ccm"), async (request, response) => {
  const params = complaintParamsSchema.safeParse(request.params);
  if (!params.success) throw new AppError(400, "INVALID_COMPLAINT", "Invalid complaint");
  response.json({ data: ccmMergeCandidatesResponseSchema.parse(await getCcmMergeCandidates(authenticatedUser(request), params.data.trackingId)) });
});

complaintsRouter.get("/ccm/routed-metadata", requireSystemRole("ccm"), async (request, response) => {
  response.json({ data: ccmRoutedMetadataResponseSchema.parse(await getCcmRoutedMetadata(authenticatedUser(request))) });
});

complaintsRouter.post("/ccm/queue/:trackingId/triage", requireSystemRole("ccm"), requireCsrfToken, async (request, response) => {
  const params = complaintParamsSchema.safeParse(request.params);
  if (!params.success) throw new AppError(400, "INVALID_COMPLAINT", "Invalid complaint");
  response.json({ data: ccmTriageResponseSchema.parse(await setCcmPriority(authenticatedUser(request), params.data.trackingId, request.body)) });
});

complaintsRouter.get("/dashboard/summary", async (request, response) => {
  const data = dashboardSummaryResponseSchema.parse(await getDashboardSummary(authenticatedUser(request)));
  response.json({ data });
});

complaintsRouter.get("/complaints", denyAdminComplaintContent, async (request, response) => {
  const query = complaintListQuerySchema.safeParse(request.query);
  if (!query.success) throw new AppError(400, "INVALID_FILTERS", "Complaint filters are invalid");
  const data = complaintListResponseSchema.parse(await listComplaints(authenticatedUser(request), query.data));
  response.json({ data });
});

complaintsRouter.get("/complaints/:trackingId/attachments/:attachmentId/download-url", denyAdminComplaintContent, async (request, response) => {
  const params = complaintAttachmentParamsSchema.safeParse(request.params);
  if (!params.success) throw new AppError(400, "INVALID_ATTACHMENT", "Invalid complaint file");
  const data = attachmentDownloadResponseSchema.parse(await getAttachmentDownload(authenticatedUser(request), params.data.trackingId, params.data.attachmentId));
  response.json({ data });
});

complaintsRouter.get("/complaints/:trackingId/identity", denyAdminComplaintContent, async (request, response) => {
  const params = complaintParamsSchema.safeParse(request.params);
  if (!params.success) throw new AppError(400, "INVALID_COMPLAINT", "Invalid complaint");
  const data = complaintIdentityResponseSchema.parse(await getComplaintIdentity(authenticatedUser(request), params.data.trackingId));
  response.json({ data });
});

complaintsRouter.get("/complaints/:trackingId/merge-status", denyAdminComplaintContent, async (request, response) => {
  const params = complaintParamsSchema.safeParse(request.params);
  if (!params.success) throw new AppError(400, "INVALID_COMPLAINT", "Invalid complaint");
  response.json({ data: mergedComplaintSummaryResponseSchema.parse(await getMergedComplaintSummary(authenticatedUser(request), params.data.trackingId)) });
});

complaintsRouter.get("/complaints/:trackingId", denyAdminComplaintContent, async (request, response) => {
  const params = complaintParamsSchema.safeParse(request.params);
  if (!params.success) throw new AppError(400, "INVALID_COMPLAINT", "Invalid complaint");
  const data = complaintDetailResponseSchema.parse(await getComplaintDetail(authenticatedUser(request), params.data.trackingId));
  response.json({ data });
});

complaintsRouter.post("/complaints/:trackingId/transitions", requireCsrfToken, async (request, response) => {
  const params = complaintParamsSchema.safeParse(request.params);
  if (!params.success) throw new AppError(400, "INVALID_COMPLAINT", "Invalid complaint");
  const data = await applyComplaintTransition(authenticatedUser(request), params.data.trackingId, request.body);
  response.json({ data });
});

complaintsRouter.post("/complaints/:trackingId/remarks", requireCsrfToken, async (request, response) => {
  const params = complaintParamsSchema.safeParse(request.params);
  if (!params.success) throw new AppError(400, "INVALID_COMPLAINT", "Invalid complaint");
  const data = await addComplaintRemark(authenticatedUser(request), params.data.trackingId, request.body);
  response.status(201).json({ data });
});

complaintsRouter.get("/complaints/:trackingId/ownership-options", denyAdminComplaintContent, async (request, response) => {
  const params = complaintParamsSchema.safeParse(request.params);
  if (!params.success) throw new AppError(400, "INVALID_COMPLAINT", "Invalid complaint");
  response.json({ data: await getOwnershipOptions(authenticatedUser(request), params.data.trackingId) });
});

complaintsRouter.post("/complaints/:trackingId/delegate", requireCsrfToken, async (request, response) => {
  const params = complaintParamsSchema.safeParse(request.params);
  if (!params.success) throw new AppError(400, "INVALID_COMPLAINT", "Invalid complaint");
  response.status(201).json({ data: await delegateComplaint(authenticatedUser(request), params.data.trackingId, request.body) });
});

complaintsRouter.post("/complaints/:trackingId/tasks/:taskId/reassign", requireCsrfToken, async (request, response) => {
  const params = complaintTaskParamsSchema.safeParse(request.params);
  if (!params.success) throw new AppError(400, "INVALID_TASK", "Invalid complaint task");
  response.json({ data: await reassignComplaintTask(authenticatedUser(request), params.data.trackingId, params.data.taskId, request.body) });
});

complaintsRouter.post("/complaints/:trackingId/forward", requireCsrfToken, async (request, response) => {
  const params = complaintParamsSchema.safeParse(request.params);
  if (!params.success) throw new AppError(400, "INVALID_COMPLAINT", "Invalid complaint");
  response.json({ data: await forwardComplaint(authenticatedUser(request), params.data.trackingId, request.body) });
});

complaintsRouter.post("/complaints/:trackingId/merge", requireCsrfToken, async (request, response) => {
  const params = complaintParamsSchema.safeParse(request.params);
  if (!params.success) throw new AppError(400, "INVALID_COMPLAINT", "Invalid complaint");
  response.json({ data: mergeComplaintResponseSchema.parse(await mergeComplaint(authenticatedUser(request), params.data.trackingId, request.body)) });
});

complaintsRouter.post("/complaints/:trackingId/escalate", requireCsrfToken, async (request, response) => {
  const params = complaintParamsSchema.safeParse(request.params);
  if (!params.success) throw new AppError(400, "INVALID_COMPLAINT", "Invalid complaint");
  response.json({ data: await escalateComplaint(authenticatedUser(request), params.data.trackingId) });
});

complaintsRouter.post("/complaints/:trackingId/share", requireCsrfToken, async (request, response) => {
  const params = complaintParamsSchema.safeParse(request.params);
  if (!params.success) throw new AppError(400, "INVALID_COMPLAINT", "Invalid complaint");
  response.json({ data: await shareComplaint(authenticatedUser(request), params.data.trackingId, request.body) });
});

complaintsRouter.get("/components/selectable", requireSystemRole("user"), async (request, response) => {
  const query = categoryQuerySchema.safeParse(request.query);
  if (!query.success || query.data.category === "Not sure") {
    throw new AppError(400, "INVALID_CATEGORY", "Choose Academic or Administration components");
  }
  const data = selectableComponentsResponseSchema.parse(await getSelectableComponents(student(request), query.data.category));
  response.json({ data });
});

complaintsRouter.get("/components/:id/resolvers", requireSystemRole("user"), async (request, response) => {
  const params = resolverParamsSchema.safeParse(request.params);
  if (!params.success) throw new AppError(400, "INVALID_COMPONENT", "Invalid component");
  const data = componentResolversResponseSchema.parse(await getComponentResolvers(student(request), params.data.id));
  response.json({ data });
});

complaintsRouter.post("/attachments/upload-url", requireSystemRole("user"), requireCsrfToken, async (request, response) => {
  const data = attachmentUploadResponseSchema.parse(await requestAttachmentUpload(student(request).id, request.body));
  response.status(201).json({ data });
});

complaintsRouter.post("/attachments/:id/confirm", requireSystemRole("user"), requireCsrfToken, async (request, response) => {
  const params = attachmentParamsSchema.safeParse(request.params);
  if (!params.success) throw new AppError(400, "INVALID_ATTACHMENT", "Invalid attachment");
  const data = attachmentConfirmResponseSchema.parse(await confirmAttachmentUpload(student(request).id, params.data.id));
  response.json({ data });
});

complaintsRouter.post("/complaints", requireSystemRole("user"), requireCsrfToken, async (request, response) => {
  const data = await submitComplaint(student(request), request.body);
  response.status(201).json({ data });
});
