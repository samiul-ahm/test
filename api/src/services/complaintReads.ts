import { Prisma, type ComplaintStatus as DbComplaintStatus, type ComplaintTaskStatus as DbComplaintTaskStatus } from "@prisma/client";
import { ALLOWED_TRANSITIONS, COMPLAINT_STATUS, complaintListQuerySchema, type ComplaintStatus, type ComplaintTaskStatus } from "@cmp3/shared";
import { prisma } from "../db/client.js";
import { getDownloadUrl } from "../integrations/storage.js";
import { AppError } from "../middleware/errors.js";
import type { SessionUser } from "../types/auth.js";
import { complaintListWhere, resolveComplaintAccess } from "./access.js";
import { identityAuditEntries } from "./identityAudit.js";

const closedStatuses = ["Closed", "MergedDuplicate"] as const;

function mapCategory(category: string): "Academic" | "Administration" | "Not sure" {
  if (category === "NotSure") return "Not sure";
  if (category === "Administration") return "Administration";
  return "Academic";
}

function mapStatus(status: string): string {
  const values: Record<string, string> = {
    InProgress: "In progress",
    NeedsInfoFromStudent: "Needs info from student",
    ResolutionProposed: "Resolution proposed",
    MergedDuplicate: "Merged (duplicate)",
  };
  return values[status] ?? status;
}

const taskStatusLabels: Record<DbComplaintTaskStatus, ComplaintTaskStatus> = {
  Assigned: "Assigned",
  InProgress: "In progress",
  ResolutionProposed: "Resolution proposed",
};

function mapTaskStatus(status: DbComplaintTaskStatus): ComplaintTaskStatus {
  return taskStatusLabels[status];
}

function mapStatusToDb(status: ComplaintStatus): DbComplaintStatus {
  const values: Record<ComplaintStatus, DbComplaintStatus> = {
    Submitted: "Submitted",
    Triaged: "Triaged",
    Assigned: "Assigned",
    "In progress": "InProgress",
    "Needs info from student": "NeedsInfoFromStudent",
    "Resolution proposed": "ResolutionProposed",
    Closed: "Closed",
    "Merged (duplicate)": "MergedDuplicate",
    Reopened: "Reopened",
    Appealed: "Appealed",
  };
  return values[status];
}

function caseTitle(description: string): string {
  const firstLine = description.trim().split(/[\n.!?]/, 1)[0]?.trim() ?? "Complaint details";
  return firstLine.length > 157 ? `${firstLine.slice(0, 157).trimEnd()}…` : firstLine || "Complaint details";
}

function isOverdue(dueDate: Date | null, status: string, now = new Date()): boolean {
  return dueDate !== null && dueDate < now && !closedStatuses.includes(status as (typeof closedStatuses)[number]);
}

const ownerRoleSelect = {
  name: true,
  members: {
    select: { userId: true, title: true, memberRole: true },
  },
} satisfies Prisma.ComponentSelect;

function ownerDetails(
  ownedByCcm: boolean,
  ownerUserId: string | null,
  owner: { name: string } | null,
  component: { name: string; members: { userId: string; title: string; memberRole: "senior_resolver" | "resolver" }[] } | null,
) {
  const membership = ownerUserId ? component?.members.find((member) => member.userId === ownerUserId) : undefined;
  return {
    ownerName: owner?.name ?? null,
    ownerTitle: membership?.title ?? null,
    ownerMemberRole: membership?.memberRole ?? null,
    ownerRole: ownedByCcm ? "CCM member" : membership?.title ?? (component ? `${component.name} owner` : "Component owner"),
  };
}

export async function listComplaints(user: SessionUser, input: unknown) {
  if (user.systemRole === "admin") throw new AppError(403, "FORBIDDEN", "Admins cannot access complaint content");
  const parsed = complaintListQuerySchema.safeParse(input);
  if (!parsed.success) throw new AppError(400, "INVALID_FILTERS", "Complaint filters are invalid");
  const { search, status, priority, componentId, overdueOnly, page, pageSize } = parsed.data;
  const now = new Date();
  const conditions: Prisma.ComplaintWhereInput[] = [complaintListWhere(user)];
  if (status) conditions.push({ status: mapStatusToDb(status) });
  if (priority) conditions.push({ priority });
  if (componentId) conditions.push({ componentId });
  if (overdueOnly === "true") conditions.push({ dueDate: { lt: now }, status: { notIn: [...closedStatuses] } });
  if (search) {
    const searchConditions: Prisma.ComplaintWhereInput[] = [
      { trackingId: { contains: search, mode: "insensitive" } },
      { description: { contains: search, mode: "insensitive" } },
      { component: { name: { contains: search, mode: "insensitive" } } },
    ];
    conditions.push({ OR: searchConditions });
  }
  const where: Prisma.ComplaintWhereInput = { AND: conditions };

  const [records, total, componentRecords] = await prisma.$transaction([
    prisma.complaint.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        trackingId: true,
        description: true,
        componentId: true,
        category: true,
        status: true,
        priority: true,
        dueDate: true,
        createdAt: true,
        updatedAt: true,
        ownedByCcm: true,
        ownerUserId: true,
        owner: { select: { name: true } },
        component: { select: { name: true } },
        ownerComponent: { select: ownerRoleSelect },
      },
    }),
    prisma.complaint.count({ where }),
    prisma.complaint.findMany({
      where: complaintListWhere(user),
      distinct: ["componentId"],
      orderBy: { componentId: "asc" },
      select: { componentId: true, component: { select: { name: true } } },
    }),
  ]);

  return {
    page,
    pageSize,
    total,
    components: componentRecords.flatMap((item) => item.componentId && item.component ? [{ id: item.componentId, name: item.component.name }] : []),
    items: records.map((complaint) => ({
      id: complaint.id,
      trackingId: complaint.trackingId,
      title: caseTitle(complaint.description),
      component: complaint.component?.name ?? (complaint.ownedByCcm ? "CCM Queue" : "Unrouted"),
      componentId: complaint.componentId,
      category: mapCategory(complaint.category),
      status: mapStatus(complaint.status),
      priority: complaint.priority,
      ...ownerDetails(complaint.ownedByCcm, complaint.ownerUserId, complaint.owner, complaint.ownerComponent),
      dueDate: complaint.dueDate?.toISOString() ?? null,
      overdue: isOverdue(complaint.dueDate, complaint.status, now),
      createdAt: complaint.createdAt.toISOString(),
      updatedAt: complaint.updatedAt.toISOString(),
    })),
  };
}

export async function getDashboardSummary(user: SessionUser) {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  if (user.systemRole === "admin") {
    const [activeAccounts, total, active, resolvedThisMonth, overdue] = await prisma.$transaction([
      prisma.user.count({ where: { isActive: true } }),
      prisma.complaint.count(),
      prisma.complaint.count({ where: { status: { notIn: [...closedStatuses] } } }),
      prisma.complaint.count({ where: { status: "Closed", outcome: "Resolved", closedAt: { gte: monthStart } } }),
      prisma.complaint.count({ where: { dueDate: { lt: now }, status: { notIn: [...closedStatuses] } } }),
    ]);
    return { activeAccounts, total, active, resolvedThisMonth, overdue, triagePending: 0 };
  }

  const scope = complaintListWhere(user);
  const [total, active, resolvedThisMonth, overdue, triagePending] = await prisma.$transaction([
    prisma.complaint.count({ where: scope }),
    prisma.complaint.count({ where: { AND: [scope, { status: { notIn: [...closedStatuses] } }] } }),
    prisma.complaint.count({ where: { AND: [scope, { status: "Closed", outcome: "Resolved", closedAt: { gte: monthStart } }] } }),
    prisma.complaint.count({ where: { AND: [scope, { dueDate: { lt: now }, status: { notIn: [...closedStatuses] } }] } }),
    prisma.complaint.count({ where: { AND: [scope, { status: "Submitted", ownedByCcm: true }] } }),
  ]);
  return { total, active, resolvedThisMonth, overdue, triagePending };
}

export async function getComplaintDetail(user: SessionUser, trackingId: string) {
  if (user.systemRole === "admin") throw new AppError(403, "FORBIDDEN", "Admins cannot access complaint content");
  const complaint = await prisma.complaint.findUnique({ where: { trackingId }, select: { id: true } });
  if (!complaint) throw new AppError(404, "COMPLAINT_NOT_FOUND", "The complaint is unavailable");
  const access = await resolveComplaintAccess(user, complaint.id);
  const row = await prisma.complaint.findUnique({
    where: { id: complaint.id },
    select: {
      id: true,
      trackingId: true,
      componentId: true,
      description: true,
      category: true,
      status: true,
      priority: true,
      dueDate: true,
      outcome: true,
      resolutionText: true,
      resolutionReason: true,
      resumeStatus: true,
      createdAt: true,
      ownedByCcm: true,
      ownerUserId: true,
      owner: { select: { name: true } },
      component: { select: { name: true } },
      ownerComponent: { select: ownerRoleSelect },
      mergedInto: {
        select: {
          trackingId: true,
          status: true,
          ownerUserId: true,
          ownedByCcm: true,
          ownerComponent: { select: ownerRoleSelect },
        },
      },
      timelineEvents: {
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        select: { id: true, type: true, actorRole: true, fromValue: true, toValue: true, note: true, createdAt: true },
      },
      tasks: {
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        select: {
          id: true,
          componentId: true,
          status: true,
          dueDate: true,
          assignedResolverId: true,
          assignedResolver: { select: { name: true } },
          component: { select: { name: true, members: { select: { userId: true, title: true, memberRole: true } } } },
          remarks: { orderBy: { createdAt: "asc" }, select: { id: true, body: true, authorId: true, author: { select: { name: true } }, createdAt: true } },
        },
      },
      remarks: {
        where: { taskId: null },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        select: { id: true, body: true, authorId: true, author: { select: { name: true } }, createdAt: true },
      },
      attachments: {
        where: { status: "attached" },
        orderBy: { createdAt: "asc" },
        select: { id: true, fileName: true, mimeType: true, sizeBytes: true },
      },
    },
  });
  if (!row) throw new AppError(404, "COMPLAINT_NOT_FOUND", "The complaint is unavailable");
  const now = new Date();
  const status = mapStatus(row.status) as ComplaintStatus;
  const transitionTargets = status === COMPLAINT_STATUS.NEEDS_INFO
    ? access.roles.includes("Complainer") && row.resumeStatus ? [mapStatus(row.resumeStatus) as ComplaintStatus] : []
    : [...new Set(ALLOWED_TRANSITIONS
      .filter((rule) => !rule.action && rule.from.includes(status) && rule.roles.some((role) => access.roles.includes(role)))
      .map((rule) => rule.to)
      .filter((target) => target !== COMPLAINT_STATUS.MERGED && target !== COMPLAINT_STATUS.REOPENED && target !== COMPLAINT_STATUS.APPEALED && target !== COMPLAINT_STATUS.ASSIGNED)
      .filter((target) => !(target === COMPLAINT_STATUS.RESOLUTION_PROPOSED && row.tasks.length > 0 && access.roles.includes("Owner") && !access.roles.includes("Assigned Resolver"))))];
  const availableTransitions = transitionTargets
    .filter((target) => target !== COMPLAINT_STATUS.RESOLUTION_PROPOSED || !access.roles.includes("Assigned Resolver") ||
      row.tasks.some((task) => task.assignedResolverId === user.id && task.status === "InProgress"))
    .filter((target) => target !== COMPLAINT_STATUS.IN_PROGRESS || !access.roles.includes("Assigned Resolver") ||
      row.tasks.some((task) => task.assignedResolverId === user.id && task.status === "Assigned"));
  return {
    id: row.id,
    trackingId: row.trackingId,
    componentId: row.componentId,
    title: caseTitle(row.description),
    description: row.description,
    category: mapCategory(row.category),
    component: row.component?.name ?? (row.ownedByCcm ? "CCM Queue" : "Unrouted"),
    status,
    priority: row.priority,
    ...ownerDetails(row.ownedByCcm, row.ownerUserId, row.owner, row.ownerComponent),
    dueDate: row.dueDate?.toISOString() ?? null,
    overdue: isOverdue(row.dueDate, row.status, now),
    outcome: row.outcome,
    resolutionText: row.resolutionText,
    resolutionReason: row.resolutionReason,
    availableTransitions,
    canAddCaseRemark: access.canOwnerAct && row.tasks.length === 0 && status === COMPLAINT_STATUS.IN_PROGRESS,
    canManageOwnership: access.canOwnerAct && access.roles.includes("Owner"),
    createdAt: row.createdAt.toISOString(),
    canRequestIdentity: access.canSeeIdentity,
    mergedInto: row.mergedInto ? {
      trackingId: row.mergedInto.trackingId,
      status: mapStatus(row.mergedInto.status) as ComplaintStatus,
      ownerRole: ownerDetails(row.mergedInto.ownedByCcm, row.mergedInto.ownerUserId, null, row.mergedInto.ownerComponent).ownerRole,
    } : null,
    timeline: row.timelineEvents.map((event) => ({
      id: event.id,
      type: event.type,
      actorRole: event.actorRole,
      fromValue: event.fromValue,
      toValue: event.toValue,
      note: event.note,
      createdAt: event.createdAt.toISOString(),
    })),
    tasks: row.tasks.map((task) => ({
      id: task.id,
      componentId: task.componentId,
      component: task.component.name,
      status: mapTaskStatus(task.status),
      dueDate: task.dueDate?.toISOString() ?? null,
      assigneeRole: task.assignedResolverId ? "Assigned Resolver" : null,
      assigneeName: task.assignedResolver?.name ?? null,
      assigneeTitle: task.component.members.find((member) => member.userId === task.assignedResolverId)?.title ?? null,
      assigneeMemberRole: task.component.members.find((member) => member.userId === task.assignedResolverId)?.memberRole ?? null,
      canWrite: access.canWriteTask(task.id),
      remarks: task.remarks.map((remark) => {
        const authorMembership = task.component.members.find((member) => member.userId === remark.authorId);
        return {
          id: remark.id,
          body: remark.body,
          authorName: remark.author.name,
          authorRole: "Assigned Resolver",
          authorTitle: authorMembership?.title ?? null,
          authorMemberRole: authorMembership?.memberRole ?? null,
          createdAt: remark.createdAt.toISOString(),
        };
      }),
    })),
    remarks: row.remarks.map((remark) => {
      const authorMembership = row.ownerComponent?.members.find((member) => member.userId === remark.authorId);
      return {
        id: remark.id,
        body: remark.body,
        authorName: remark.author.name,
        authorRole: row.ownedByCcm ? "CCM member" : "Owner",
        authorTitle: authorMembership?.title ?? null,
        authorMemberRole: authorMembership?.memberRole ?? null,
        createdAt: remark.createdAt.toISOString(),
      };
    }),
    attachments: row.attachments,
  };
}

export async function getMergedComplaintSummary(user: SessionUser, trackingId: string) {
  if (user.systemRole === "admin") throw new AppError(403, "FORBIDDEN", "Admins cannot access complaint content");
  const target = await prisma.complaint.findUnique({
    where: { trackingId },
    select: {
      id: true,
      trackingId: true,
      status: true,
      ownedByCcm: true,
      ownerUserId: true,
      ownerComponent: { select: { name: true, members: { select: { userId: true, title: true } } } },
    },
  });
  if (!target) throw new AppError(404, "COMPLAINT_NOT_FOUND", "The complaint is unavailable");

  let canReadSummary = false;
  try {
    await resolveComplaintAccess(user, target.id);
    canReadSummary = true;
  } catch (error) {
    if (!(error instanceof AppError) || error.status !== 404) throw error;
  }
  if (!canReadSummary) {
    const source = await prisma.complaint.findFirst({
      where: { mergedIntoId: target.id, AND: [complaintListWhere(user)] },
      select: { id: true },
    });
    canReadSummary = source !== null;
  }
  if (!canReadSummary) throw new AppError(404, "COMPLAINT_NOT_FOUND", "The complaint is unavailable");

  const [tasks, resolution] = await Promise.all([
    prisma.complaintTask.findMany({
      where: { complaintId: target.id },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: { status: true, component: { select: { name: true } } },
    }),
    prisma.complaint.findUniqueOrThrow({ where: { id: target.id }, select: { resolutionText: true } }),
  ]);
  const ownerMembership = target.ownerUserId ? target.ownerComponent?.members.find((member) => member.userId === target.ownerUserId) : undefined;
  return {
    trackingId: target.trackingId,
    status: mapStatus(target.status) as ComplaintStatus,
    ownerRole: target.ownedByCcm ? "CCM" : ownerMembership?.title ?? `${target.ownerComponent?.name ?? "Component"} owner`,
    tasks: tasks.map((task) => ({ component: task.component.name, status: mapTaskStatus(task.status) })),
    resolutionText: resolution.resolutionText,
  };
}

export async function getComplaintIdentity(user: SessionUser, trackingId: string) {
  if (user.systemRole === "admin") throw new AppError(403, "FORBIDDEN", "Admins cannot access complaint identity");
  return prisma.$transaction(async (tx) => {
    const complaint = await tx.complaint.findUnique({ where: { trackingId }, select: { id: true } });
    if (!complaint) throw new AppError(404, "COMPLAINT_NOT_FOUND", "The complaint is unavailable");
    const access = await resolveComplaintAccess(user, complaint.id, tx);
    const identityScopes: Prisma.ComplaintParticipantWhereInput[] = [{ userId: user.id }];
    if (access.roles.includes("Owner") || access.roles.includes("Assigned Resolver")) identityScopes.push({ isAnonymous: false });
    identityScopes.push({ isAnonymous: true, revealGrants: { some: { resolverUserId: user.id, status: "granted" } } });
    const participants = await tx.complaintParticipant.findMany({
      where: { complaintId: complaint.id, OR: identityScopes },
      select: { id: true, kind: true, user: { select: { name: true, email: true } } },
    });
    if (!participants.length) throw new AppError(403, "IDENTITY_NOT_AVAILABLE", "You do not have permission to view this identity");
    await tx.identityAccessAudit.createMany({ data: identityAuditEntries(complaint.id, user.id, participants) });
    return { participants: participants.map((participant) => ({
      kind: participant.kind,
      name: participant.user.name,
      title: "Student",
      email: participant.user.email,
    })) };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}

export async function getAttachmentDownload(user: SessionUser, trackingId: string, attachmentId: string) {
  if (user.systemRole === "admin") throw new AppError(403, "FORBIDDEN", "Admins cannot access complaint content");
  const complaint = await prisma.complaint.findUnique({ where: { trackingId }, select: { id: true } });
  if (!complaint) throw new AppError(404, "COMPLAINT_NOT_FOUND", "The complaint is unavailable");
  await resolveComplaintAccess(user, complaint.id);
  const attachment = await prisma.attachment.findFirst({
    where: { id: attachmentId, complaintId: complaint.id, status: "attached" },
    select: { storageKey: true, fileName: true },
  });
  if (!attachment) throw new AppError(404, "ATTACHMENT_NOT_FOUND", "The file is unavailable");
  try {
    return { url: await getDownloadUrl(attachment.storageKey, attachment.fileName) };
  } catch (error) {
    if (error instanceof Error && error.message === "Neon Object Storage is not configured") {
      throw new AppError(503, "STORAGE_UNAVAILABLE", "File storage is not configured");
    }
    throw error;
  }
}
