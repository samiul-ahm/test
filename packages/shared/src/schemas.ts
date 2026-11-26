import { z } from "zod";
import { COMPLAINT_CATEGORIES, COMPLAINT_ROLES, COMPLAINT_STATUSES, COMPLAINT_TASK_STATUSES, COMPONENT_MEMBER_ROLES, MOCK_USER_ROLES, PRIORITIES, SYSTEM_ROLES } from "./enums.js";

export const complaintStatusSchema = z.enum(COMPLAINT_STATUSES);
export const complaintTaskStatusSchema = z.enum(COMPLAINT_TASK_STATUSES);
export const complaintRoleSchema = z.enum(COMPLAINT_ROLES);
export const mockUserRoleSchema = z.enum(MOCK_USER_ROLES);
export const systemRoleSchema = z.enum(SYSTEM_ROLES);
export const componentMemberRoleSchema = z.enum(COMPONENT_MEMBER_ROLES);
export const prioritySchema = z.enum(PRIORITIES);
export const complaintCategorySchema = z.enum(COMPLAINT_CATEGORIES);
export const trackingIdSchema = z.string().trim().min(1).max(40);
export const userIdSchema = z.string().uuid();
export const attachmentContentTypeSchema = z.enum([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);
export const attachmentUploadRequestSchema = z.object({
  fileName: z.string().trim().min(1).max(255),
  contentType: attachmentContentTypeSchema,
  sizeBytes: z.number().int().positive().max(10 * 1024 * 1024),
}).strict();
export const attachmentUploadResponseSchema = z.object({
  attachmentId: userIdSchema,
  uploadUrl: z.string().url(),
  method: z.literal("PUT"),
  headers: z.object({ "Content-Type": attachmentContentTypeSchema }).strict(),
}).strict();
export const attachmentConfirmResponseSchema = z.object({ attachmentId: userIdSchema, status: z.literal("uploaded") }).strict();
export const complaintSubmissionSchema = z.object({
  category: complaintCategorySchema,
  componentId: userIdSchema.nullable(),
  description: z.string().trim().min(150).max(20_000),
  priorityHint: prioritySchema.nullable(),
  isAnonymous: z.boolean(),
  identityResolverId: userIdSchema.nullable(),
  anonymityAcknowledged: z.boolean(),
  publicOptIn: z.boolean(),
  flaggedAlreadyRaised: z.boolean(),
  attachmentIds: z.array(userIdSchema).max(5),
}).strict();
export const complaintSubmissionResponseSchema = z.object({
  id: userIdSchema,
  trackingId: trackingIdSchema,
  status: z.literal("Submitted"),
  category: complaintCategorySchema,
  componentId: userIdSchema.nullable(),
  createdAt: z.string().datetime(),
}).strict();

export const complaintListQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  status: complaintStatusSchema.optional(),
  priority: prioritySchema.optional(),
  componentId: userIdSchema.optional(),
  overdueOnly: z.enum(["true", "false"]).optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
}).strict();
export type ComplaintListQuery = z.infer<typeof complaintListQuerySchema>;

const isoDateSchema = z.string().datetime();
const complaintListItemSchema = z.object({
  id: userIdSchema,
  trackingId: trackingIdSchema,
  title: z.string().min(1).max(160),
  component: z.string().min(1).max(160),
  componentId: userIdSchema.nullable(),
  category: complaintCategorySchema,
  status: complaintStatusSchema,
  priority: prioritySchema.nullable(),
  ownerRole: z.string().min(1).max(120),
  ownerName: z.string().nullable(),
  ownerTitle: z.string().nullable(),
  ownerMemberRole: componentMemberRoleSchema.nullable(),
  dueDate: isoDateSchema.nullable(),
  overdue: z.boolean(),
  createdAt: isoDateSchema,
  updatedAt: isoDateSchema,
}).strict();

export const complaintListResponseSchema = z.object({
  items: z.array(complaintListItemSchema),
  components: z.array(z.object({ id: userIdSchema, name: z.string().min(1).max(160) }).strict()),
  page: z.number().int().positive(),
  pageSize: z.number().int().positive(),
  total: z.number().int().nonnegative(),
}).strict();

export const transitionPayloadSchema = z.object({
  priority: prioritySchema.optional(),
  taskId: userIdSchema.optional(),
  outcome: z.enum(["Resolved", "Rejected"]).optional(),
  resolutionText: z.string().trim().min(1).max(10_000).optional(),
  reason: z.string().trim().min(1).max(10_000).optional(),
  message: z.string().trim().min(1).max(10_000).optional(),
}).strict();

export const complaintTransitionRequestSchema = z.object({
  to: complaintStatusSchema,
  payload: transitionPayloadSchema,
}).strict();

export const complaintTransitionResponseSchema = z.object({
  status: complaintStatusSchema,
  priority: prioritySchema.nullable(),
  dueDate: isoDateSchema.nullable(),
  outcome: z.enum(["Resolved", "Rejected"]).nullable(),
  resolutionText: z.string().nullable(),
  resolutionReason: z.string().nullable(),
}).strict();

export const complaintRemarkRequestSchema = z.object({
  body: z.string().trim().min(1).max(10_000),
  taskId: userIdSchema.optional(),
}).strict();

export const complaintRemarkResponseSchema = z.object({
  id: userIdSchema,
  body: z.string(),
  createdAt: isoDateSchema,
}).strict();
export type ComplaintTransitionRequest = z.infer<typeof complaintTransitionRequestSchema>;
export type ComplaintRemarkRequest = z.infer<typeof complaintRemarkRequestSchema>;

export const delegateComplaintRequestSchema = z.object({
  resolverId: userIdSchema,
  priority: prioritySchema.optional(),
}).strict();
export const reassignComplaintTaskRequestSchema = z.object({ resolverId: userIdSchema }).strict();
export const forwardComplaintRequestSchema = z.object({ componentId: userIdSchema }).strict();
export const escalateComplaintRequestSchema = z.object({}).strict();
export const shareComplaintRequestSchema = z.object({ componentIds: z.array(userIdSchema).min(1).max(10) }).strict();
export const mergeComplaintRequestSchema = z.object({ survivorTrackingId: trackingIdSchema }).strict();
export const ccmTriageRequestSchema = z.object({ priority: prioritySchema }).strict();
export const ccmTriageResponseSchema = z.object({ status: complaintStatusSchema, priority: prioritySchema, dueDate: isoDateSchema }).strict();
const ccmQueueItemSchema = z.object({
  id: userIdSchema,
  trackingId: trackingIdSchema,
  title: z.string().min(1).max(160),
  description: z.string().max(20_000),
  status: complaintStatusSchema,
  priority: prioritySchema.nullable(),
  dueDate: isoDateSchema.nullable(),
  flaggedAlreadyRaised: z.boolean(),
  coSignerCount: z.number().int().nonnegative(),
  createdAt: isoDateSchema,
  updatedAt: isoDateSchema,
}).strict();
export const ccmQueueResponseSchema = z.object({
  items: z.array(ccmQueueItemSchema),
  components: z.array(z.object({
    id: userIdSchema,
    name: z.string().min(1).max(160),
    category: z.enum(["Academic", "Administration"]),
    seniorResolverTitle: z.string().min(1).max(120),
  }).strict()),
}).strict();
export const ccmMergeCandidatesResponseSchema = z.object({
  items: z.array(z.object({
    id: userIdSchema,
    trackingId: trackingIdSchema,
    title: z.string().min(1).max(160),
    component: z.string().min(1).max(160),
    status: complaintStatusSchema,
    coSignerCount: z.number().int().nonnegative(),
  }).strict()),
}).strict();
export const ccmRoutedMetadataResponseSchema = z.object({
  items: z.array(z.object({
    trackingId: trackingIdSchema,
    destination: z.string().min(1).max(160),
    status: complaintStatusSchema,
    priority: prioritySchema.nullable(),
    dueDate: isoDateSchema.nullable(),
    createdAt: isoDateSchema,
    updatedAt: isoDateSchema,
  }).strict()),
}).strict();
export const mergeComplaintResponseSchema = z.object({
  status: z.literal("Merged (duplicate)"),
  mergedIntoTrackingId: trackingIdSchema,
}).strict();
export const mergedComplaintSummaryResponseSchema = z.object({
  trackingId: trackingIdSchema,
  status: complaintStatusSchema,
  ownerRole: z.string().min(1).max(120),
  tasks: z.array(z.object({ component: z.string().min(1).max(160), status: complaintTaskStatusSchema }).strict()),
  resolutionText: z.string().max(10_000).nullable(),
}).strict();
export const ownershipComponentOptionsResponseSchema = z.object({
  components: z.array(z.object({
    id: userIdSchema,
    name: z.string().min(1).max(160),
    category: complaintCategorySchema,
    parentComponentId: userIdSchema.nullable(),
    rankLevel: z.number().int(),
    seniorResolverId: userIdSchema.nullable(),
    seniorResolverTitle: z.string().nullable(),
    resolvers: z.array(z.object({ id: userIdSchema, name: z.string().min(1).max(160), title: z.string().min(1).max(120), memberRole: componentMemberRoleSchema }).strict()),
  }).strict()),
}).strict();
export type DelegateComplaintRequest = z.infer<typeof delegateComplaintRequestSchema>;
export type ReassignComplaintTaskRequest = z.infer<typeof reassignComplaintTaskRequestSchema>;
export type ForwardComplaintRequest = z.infer<typeof forwardComplaintRequestSchema>;
export type ShareComplaintRequest = z.infer<typeof shareComplaintRequestSchema>;

export const dashboardSummaryResponseSchema = z.object({
  activeAccounts: z.number().int().nonnegative().optional(),
  total: z.number().int().nonnegative(),
  active: z.number().int().nonnegative(),
  resolvedThisMonth: z.number().int().nonnegative(),
  overdue: z.number().int().nonnegative(),
  triagePending: z.number().int().nonnegative(),
}).strict();

export const complaintDetailResponseSchema = z.object({
  id: userIdSchema,
  trackingId: trackingIdSchema,
  componentId: userIdSchema.nullable(),
  title: z.string().min(1).max(160),
  description: z.string().max(20_000),
  category: complaintCategorySchema,
  component: z.string().min(1).max(160),
  status: complaintStatusSchema,
  priority: prioritySchema.nullable(),
  ownerRole: z.string().min(1).max(120),
  ownerName: z.string().nullable(),
  ownerTitle: z.string().nullable(),
  ownerMemberRole: componentMemberRoleSchema.nullable(),
  dueDate: isoDateSchema.nullable(),
  overdue: z.boolean(),
  outcome: z.enum(["Resolved", "Rejected"]).nullable(),
  resolutionText: z.string().nullable(),
  resolutionReason: z.string().nullable(),
  availableTransitions: z.array(complaintStatusSchema),
  canAddCaseRemark: z.boolean(),
  canManageOwnership: z.boolean(),
  createdAt: isoDateSchema,
  canRequestIdentity: z.boolean(),
  mergedInto: z.object({
    trackingId: trackingIdSchema,
    status: complaintStatusSchema,
    ownerRole: z.string().min(1).max(120),
  }).strict().nullable(),
  timeline: z.array(z.object({
    id: userIdSchema,
    type: z.string().min(1).max(80),
    actorRole: z.string().min(1).max(80),
    fromValue: z.string().nullable(),
    toValue: z.string().nullable(),
    note: z.string().nullable(),
    createdAt: isoDateSchema,
  }).strict()),
  tasks: z.array(z.object({
    id: userIdSchema,
    componentId: userIdSchema,
    component: z.string().min(1).max(160),
    status: z.string().min(1).max(80),
    dueDate: isoDateSchema.nullable(),
    assigneeRole: z.string().nullable(),
    assigneeName: z.string().nullable(),
    assigneeTitle: z.string().nullable(),
    assigneeMemberRole: componentMemberRoleSchema.nullable(),
    canWrite: z.boolean(),
    remarks: z.array(z.object({
      id: userIdSchema,
      body: z.string(),
      authorName: z.string().nullable(),
      authorRole: z.string().min(1).max(80),
      authorTitle: z.string().nullable(),
      authorMemberRole: componentMemberRoleSchema.nullable(),
      createdAt: isoDateSchema,
    }).strict()),
  }).strict()),
  remarks: z.array(z.object({
    id: userIdSchema,
    body: z.string(),
    authorName: z.string().nullable(),
    authorRole: z.string().min(1).max(80),
    authorTitle: z.string().nullable(),
    authorMemberRole: componentMemberRoleSchema.nullable(),
    createdAt: isoDateSchema,
  }).strict()),
  attachments: z.array(z.object({
    id: userIdSchema,
    fileName: z.string().min(1).max(255),
    mimeType: attachmentContentTypeSchema,
    sizeBytes: z.number().int().positive(),
  }).strict()),
}).strict();

export const complaintIdentityResponseSchema = z.object({
  participants: z.array(z.object({
    kind: z.enum(["complainer", "cosigner"]),
    name: z.string().min(1).max(160),
    title: z.string().nullable(),
    email: z.string().email().max(255),
  }).strict()),
}).strict();

export const attachmentDownloadResponseSchema = z.object({
  url: z.string().url(),
}).strict();
export const selectableComponentSchema = z.object({ id: userIdSchema, name: z.string().min(1).max(160) }).strict();
export type SelectableComponent = z.infer<typeof selectableComponentSchema>;
export const selectableComponentsResponseSchema = z.object({
  departmentComponentId: userIdSchema.nullable(),
  components: z.array(selectableComponentSchema),
}).strict();
export const componentResolverSchema = z.object({
  id: userIdSchema,
  name: z.string().min(1).max(160),
  title: z.string().min(1).max(120),
}).strict();
export const componentResolversResponseSchema = z.object({ componentId: userIdSchema, resolvers: z.array(componentResolverSchema) }).strict();
export const baseComplaintSchema = z.object({
  id: z.string().uuid(),
  trackingId: trackingIdSchema,
  status: complaintStatusSchema,
  category: complaintCategorySchema,
  priority: prioritySchema.nullable(),
}).strict();

const componentSummarySchema = z.object({ id: userIdSchema, name: z.string().min(1).max(160) }).strict();

export const authUserSchema = z.object({
  id: userIdSchema,
  email: z.string().email().max(255),
  name: z.string().min(1).max(160),
  systemRole: systemRoleSchema,
  viewRole: mockUserRoleSchema,
  componentNames: z.array(z.string().min(1).max(160)),
  department: componentSummarySchema.nullable(),
  faculty: componentSummarySchema.nullable(),
}).strict();

export const loginRequestSchema = z.object({
  email: z.string().trim().email().max(255),
  password: z.string().min(1).max(256),
}).strict();

export type AuthUser = z.infer<typeof authUserSchema>;
export type LoginRequest = z.infer<typeof loginRequestSchema>;
