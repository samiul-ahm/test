import { Prisma, type ComplaintStatus } from "@prisma/client";
import {
  delegateComplaintRequestSchema,
  reassignComplaintTaskRequestSchema,
  forwardComplaintRequestSchema,
  mergeComplaintRequestSchema,
  shareComplaintRequestSchema,
  dueDateFromPriority,
} from "@cmp3/shared";
import { prisma } from "../db/client.js";
import { AppError } from "../middleware/errors.js";
import type { SessionUser } from "../types/auth.js";
import { resolveComplaintAccess } from "./access.js";

type Tx = Prisma.TransactionClient;
type OwnerContext = {
  id: string;
  trackingId: string;
  status: ComplaintStatus;
  category: "Academic" | "Administration" | "NotSure";
  componentId: string | null;
  originalComponentId: string | null;
  ownerUserId: string | null;
  ownerComponentId: string | null;
  ownedByCcm: boolean;
  isAnonymous: boolean;
  priority: "Critical" | "High" | "Medium" | "Low" | null;
  dueDate: Date | null;
  taskComponentIds: string[];
};

function failPayload(message: string): never {
  throw new AppError(400, "INVALID_OWNERSHIP_ACTION", message);
}

function assertOpen(complaint: OwnerContext) {
  if (complaint.status === "Closed" || complaint.status === "MergedDuplicate") {
    throw new AppError(409, "COMPLAINT_NOT_OPEN", "Ownership can only change on an open complaint");
  }
}

async function loadOwnerContext(tx: Tx, user: SessionUser, trackingId: string) {
  const complaint = await tx.complaint.findUnique({
    where: { trackingId },
    select: {
      id: true, trackingId: true, status: true, category: true, componentId: true, originalComponentId: true, ownerUserId: true,
      ownerComponentId: true, ownedByCcm: true, isAnonymous: true, priority: true, dueDate: true,
      tasks: { select: { componentId: true } },
    },
  });
  if (!complaint) throw new AppError(404, "COMPLAINT_NOT_FOUND", "The complaint is unavailable");
  const access = await resolveComplaintAccess(user, complaint.id, tx);
  if (!access.canOwnerAct || !(access.roles.includes("Owner") || access.roles.includes("CCM member"))) {
    throw new AppError(403, "FORBIDDEN", "Only the current Owner can change complaint ownership");
  }
  const { tasks, ...record } = complaint;
  return { ...record, taskComponentIds: tasks.map(({ componentId }) => componentId) } as OwnerContext;
}

function actorRole(user: SessionUser, complaint: OwnerContext) {
  return complaint.ownedByCcm && user.systemRole === "ccm" ? "CCM member" : "Owner";
}

async function seniorResolver(tx: Tx, componentId: string) {
  const member = await tx.componentMember.findFirst({
    where: { componentId, memberRole: "senior_resolver", user: { isActive: true } },
    orderBy: { createdAt: "asc" },
    select: { userId: true, title: true },
  });
  if (!member) throw new AppError(409, "OWNER_UNAVAILABLE", "The selected component has no active Senior Resolver");
  return member;
}

async function validateComponent(tx: Tx, complaint: OwnerContext, componentId: string) {
  const component = await tx.component.findUnique({
    where: { id: componentId },
    select: { id: true, name: true, parentComponentId: true, rankLevel: true, layer: { select: { name: true } } },
  });
  if (!component) throw new AppError(400, "INVALID_COMPONENT", "Choose a valid component");
  if (complaint.category !== "NotSure" && component.layer.name !== complaint.category) {
    throw new AppError(400, "INVALID_COMPONENT", "Choose a component in the complaint category");
  }
  return component;
}

async function validateShareComponent(tx: Tx, componentId: string) {
  const component = await tx.component.findUnique({
    where: { id: componentId },
    select: { id: true, name: true, parentComponentId: true, rankLevel: true, layer: { select: { name: true } } },
  });
  if (!component) throw new AppError(400, "INVALID_COMPONENT", "Choose a valid component");
  if (component.layer.name !== "Academic" && component.layer.name !== "Administration") {
    throw new AppError(400, "INVALID_COMPONENT", "Choose an Academic or Administration component");
  }
  return component;
}

async function roleForOwner(tx: Tx, complaint: OwnerContext, user: SessionUser) {
  if (complaint.ownedByCcm && user.systemRole === "ccm") return "senior_resolver" as const;
  if (!complaint.ownerComponentId || complaint.ownerUserId !== user.id) {
    throw new AppError(403, "FORBIDDEN", "Only the current Owner can change complaint ownership");
  }
  const membership = await tx.componentMember.findUnique({
    where: { componentId_userId: { componentId: complaint.ownerComponentId, userId: user.id } },
    select: { memberRole: true },
  });
  if (!membership) throw new AppError(403, "FORBIDDEN", "The Owner is no longer a member of this component");
  return membership.memberRole;
}

async function assertDelegationAllowed(tx: Tx, complaint: OwnerContext, user: SessionUser, targetRole: "resolver" | "senior_resolver", policyComponentId = complaint.ownerComponentId) {
  if (!policyComponentId) throw new AppError(409, "NO_OWNER_COMPONENT", "This complaint has no component Owner");
  const fromMemberRole = await roleForOwner(tx, complaint, user);
  const allowed = await tx.delegationRule.findUnique({
    where: { componentId_fromMemberRole_toMemberRole: {
      componentId: policyComponentId, fromMemberRole, toMemberRole: targetRole,
    } },
    select: { id: true },
  });
  assertDelegationRulePresent(Boolean(allowed));
}

export function assertDelegationRulePresent(hasMatchingRule: boolean) {
  if (!hasMatchingRule) throw new AppError(403, "DELEGATION_NOT_ALLOWED", "The component has no rule allowing this assignment");
}

async function clearAssignments(tx: Tx, complaintId: string) {
  await tx.complaintTask.deleteMany({ where: { complaintId } });
}

async function resetIdentityGrant(tx: Tx, complaint: OwnerContext) {
  if (!complaint.isAnonymous) return;
  await tx.identityRevealGrant.updateMany({
    where: { participant: { complaintId: complaint.id } },
    data: { resolverUserId: null, status: "pending" },
  });
}

async function appendTimeline(tx: Tx, input: {
  complaintId: string; userId: string; actorRole: string; type: "delegated" | "forwarded" | "escalated" | "shared";
  fromValue?: string | null; toValue?: string | null; note?: string | null;
}) {
  await tx.complaintTimelineEvent.create({
    data: {
      complaintId: input.complaintId, actorId: input.userId, actorRole: input.actorRole, type: input.type,
      fromValue: input.fromValue ?? null, toValue: input.toValue ?? null, note: input.note ?? null,
    },
  });
}

async function recordAnalytics(tx: Tx, name: string, properties: Prisma.InputJsonObject = {}) {
  await tx.analyticsEvent.create({ data: { name, properties } });
}

async function getParticipantIds(tx: Tx, complaintId: string) {
  return (await tx.complaintParticipant.findMany({ where: { complaintId }, select: { userId: true } })).map(({ userId }) => userId);
}

async function notifyAfterCommit(complaintId: string, recipientIds: string[], type: string) {
  try {
    const uniqueIds = [...new Set(recipientIds)];
    if (uniqueIds.length) await prisma.notification.createMany({ data: uniqueIds.map((userId) => ({ userId, complaintId, type })) });
  } catch {
    console.error("Ownership change notification creation failed");
  }
}

export async function getOwnershipOptions(user: SessionUser, trackingId: string) {
  return prisma.$transaction(async (tx) => {
    const complaint = await loadOwnerContext(tx, user, trackingId);
    const rows = await tx.component.findMany({
      orderBy: [{ rankLevel: "desc" }, { name: "asc" }],
      select: {
        id: true, name: true, parentComponentId: true, rankLevel: true, layer: { select: { name: true } },
        members: {
          where: { user: { isActive: true } },
          orderBy: [{ memberRole: "asc" }, { title: "asc" }],
          select: { userId: true, title: true, memberRole: true, user: { select: { name: true } } },
        },
        delegationRules: { where: { fromMemberRole: "senior_resolver" }, select: { toMemberRole: true } },
      },
    });
    const mapComponent = (component: typeof rows[number]) => {
      const senior = component.members.find((member) => member.memberRole === "senior_resolver");
      return {
        id: component.id,
        name: component.name,
        category: component.layer.name,
        parentComponentId: component.parentComponentId,
        rankLevel: component.rankLevel,
        seniorResolverId: senior?.userId ?? null,
        seniorResolverTitle: senior?.title ?? null,
        resolvers: component.members.filter((member) => component.delegationRules.some((rule) => rule.toMemberRole === member.memberRole))
          .map((member) => ({ id: member.userId, name: member.user.name, title: member.title, memberRole: member.memberRole })),
      };
    };
    const allComponents = rows.map(mapComponent);
    return { components: allComponents };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}

export async function delegateComplaint(user: SessionUser, trackingId: string, input: unknown) {
  const parsed = delegateComplaintRequestSchema.safeParse(input);
  if (!parsed.success) failPayload("Choose a resolver for this component");
  const result = await prisma.$transaction(async (tx) => {
    const complaint = await loadOwnerContext(tx, user, trackingId);
    if (!(complaint.status === "Triaged" || complaint.status === "Reopened" || complaint.status === "Appealed")) {
      throw new AppError(409, "INVALID_DELEGATION_STATUS", "A task can only be delegated from Triaged, Reopened, or Appealed");
    }
    if (!complaint.ownerComponentId) throw new AppError(409, "NO_OWNER_COMPONENT", "This complaint has no component Owner");
    const target = await tx.componentMember.findFirst({
      where: { componentId: complaint.ownerComponentId, userId: parsed.data.resolverId, user: { isActive: true } },
      select: { memberRole: true },
    });
    if (!target) throw new AppError(400, "INVALID_RESOLVER", "Choose an active resolver in the Owner’s component");
    await assertDelegationAllowed(tx, complaint, user, target.memberRole);
    if ((complaint.status === "Reopened" || complaint.status === "Appealed") && !parsed.data.priority) {
      failPayload("Choose a priority before resuming this case");
    }
    const now = new Date();
    const priority = parsed.data.priority ?? complaint.priority;
    const dueDate = parsed.data.priority ? dueDateFromPriority(parsed.data.priority, now) : complaint.dueDate;
    await clearAssignments(tx, complaint.id);
    const task = await tx.complaintTask.create({
      data: { complaintId: complaint.id, componentId: complaint.ownerComponentId, assignedResolverId: parsed.data.resolverId, status: "Assigned", dueDate },
      select: { id: true },
    });
    const updated = await tx.complaint.updateMany({
      where: { id: complaint.id, status: complaint.status, ownerUserId: complaint.ownerUserId },
      data: { status: "Assigned", priority, dueDate },
    });
    if (updated.count !== 1) throw new AppError(409, "COMPLAINT_CHANGED", "The complaint changed. Refresh and try again.");
    await appendTimeline(tx, { complaintId: complaint.id, userId: user.id, actorRole: actorRole(user, complaint), type: "delegated", fromValue: complaint.status, toValue: "Assigned", note: "Task assigned to a resolver" });
    await recordAnalytics(tx, "complaint_delegated", { task_count: 1 });
    if (parsed.data.priority && parsed.data.priority !== complaint.priority) {
      await tx.complaintTimelineEvent.create({ data: { complaintId: complaint.id, actorId: user.id, actorRole: actorRole(user, complaint), type: "priority_changed", fromValue: complaint.priority, toValue: parsed.data.priority } });
    }
    return { complaintId: complaint.id, taskId: task.id, status: "Assigned" as const, recipients: [...await getParticipantIds(tx, complaint.id), parsed.data.resolverId] };
  }, { timeout: 8_000, isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  await notifyAfterCommit(result.complaintId, result.recipients, "complaint_delegated");
  const { complaintId: _complaintId, recipients: _recipients, ...response } = result;
  return response;
}

export async function reassignComplaintTask(user: SessionUser, trackingId: string, taskId: string, input: unknown) {
  const parsed = reassignComplaintTaskRequestSchema.safeParse(input);
  if (!parsed.success) failPayload("Choose a resolver for this task");
  const result = await prisma.$transaction(async (tx) => {
    const complaint = await loadOwnerContext(tx, user, trackingId);
    assertOpen(complaint);
    const task = await tx.complaintTask.findFirst({ where: { id: taskId, complaintId: complaint.id }, select: { id: true, componentId: true, assignedResolverId: true } });
    if (!task) throw new AppError(404, "TASK_NOT_FOUND", "The task is unavailable");
    const target = await tx.componentMember.findFirst({
      where: { componentId: task.componentId, userId: parsed.data.resolverId, user: { isActive: true } },
      select: { memberRole: true },
    });
    if (!target) throw new AppError(400, "INVALID_RESOLVER", "Choose an active resolver in the task’s component");
    await assertDelegationAllowed(tx, complaint, user, target.memberRole, task.componentId);
    const updated = await tx.complaintTask.updateMany({ where: { id: task.id, assignedResolverId: task.assignedResolverId }, data: { assignedResolverId: parsed.data.resolverId } });
    if (updated.count !== 1) throw new AppError(409, "TASK_CHANGED", "The task changed. Refresh and try again.");
    await appendTimeline(tx, { complaintId: complaint.id, userId: user.id, actorRole: actorRole(user, complaint), type: "delegated", fromValue: task.assignedResolverId, toValue: parsed.data.resolverId, note: "Task reassigned" });
    await recordAnalytics(tx, "complaint_delegated", { task_count: 1, reassigned: true });
    const participantIds = await getParticipantIds(tx, complaint.id);
    return { complaintId: complaint.id, recipients: [...participantIds, parsed.data.resolverId] };
  }, { timeout: 8_000, isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  await notifyAfterCommit(result.complaintId, result.recipients, "complaint_task_reassigned");
  return { success: true };
}

export async function forwardComplaint(user: SessionUser, trackingId: string, input: unknown) {
  const parsed = forwardComplaintRequestSchema.safeParse(input);
  if (!parsed.success) failPayload("Choose a receiving component");
  const result = await prisma.$transaction(async (tx) => {
    const complaint = await loadOwnerContext(tx, user, trackingId);
    assertOpen(complaint);
    if (complaint.ownedByCcm && (!complaint.priority || !complaint.dueDate)) {
      throw new AppError(409, "PRIORITY_REQUIRED", "Set a priority and due date before routing this case");
    }
    const component = await validateComponent(tx, complaint, parsed.data.componentId);
    if (component.id === complaint.componentId) failPayload("Choose a different component");
    const senior = await seniorResolver(tx, component.id);
    await clearAssignments(tx, complaint.id);
    await tx.complaintViewer.deleteMany({ where: { complaintId: complaint.id, reason: { in: ["shared", "escalated_from"] } } });
    if (complaint.ownedByCcm) {
      const ccmMembers = await tx.user.findMany({ where: { systemRole: "ccm", isActive: true }, select: { id: true } });
      await tx.complaintViewer.createMany({ data: ccmMembers.map(({ id }) => ({ complaintId: complaint.id, userId: id, reason: "ccm_routing_metadata" as const })) });
    }
    await resetIdentityGrant(tx, complaint);
    const updated = await tx.complaint.updateMany({
      where: { id: complaint.id, status: complaint.status, ownerUserId: complaint.ownerUserId },
      data: {
        componentId: component.id,
        originalComponentId: complaint.originalComponentId ?? component.id,
        ownerComponentId: component.id,
        ownerUserId: senior.userId,
        ownedByCcm: false,
        status: "Triaged",
      },
    });
    if (updated.count !== 1) throw new AppError(409, "COMPLAINT_CHANGED", "The complaint changed. Refresh and try again.");
    await appendTimeline(tx, { complaintId: complaint.id, userId: user.id, actorRole: actorRole(user, complaint), type: "forwarded", fromValue: complaint.componentId, toValue: component.id, note: `Forwarded to ${component.name}` });
    if (complaint.ownedByCcm) {
      await recordAnalytics(tx, "complaint_routed", { method: "ccm", category: complaint.category });
    } else {
      await recordAnalytics(tx, "complaint_forwarded", { category: complaint.category });
    }
    const participantIds = await getParticipantIds(tx, complaint.id);
    return { complaintId: complaint.id, recipients: [...participantIds, senior.userId], participantIds, anonymous: complaint.isAnonymous };
  }, { timeout: 8_000, isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  await notifyAfterCommit(result.complaintId, result.recipients, "complaint_forwarded");
  if (result.anonymous) await notifyAfterCommit(result.complaintId, result.participantIds, "identity_reselection_required");
  const { complaintId: _complaintId, recipients: _recipients, participantIds: _participantIds, anonymous: _anonymous, ...response } = result;
  return response;
}

export async function mergeComplaint(user: SessionUser, trackingId: string, input: unknown) {
  const parsed = mergeComplaintRequestSchema.safeParse(input);
  if (!parsed.success) failPayload("Choose the complaint that will survive the merge");
  const result = await prisma.$transaction(async (tx) => {
    const duplicate = await loadOwnerContext(tx, user, trackingId);
    if (!(duplicate.status === "Submitted" || duplicate.status === "Triaged" || duplicate.status === "Assigned" || duplicate.status === "InProgress")) {
      throw new AppError(409, "INVALID_MERGE_STATUS", "This complaint can no longer be merged");
    }
    const survivor = await tx.complaint.findUnique({
      where: { trackingId: parsed.data.survivorTrackingId },
      select: {
        id: true,
        trackingId: true,
        componentId: true,
        status: true,
      },
    });
    if (!survivor || survivor.id === duplicate.id) throw new AppError(400, "INVALID_MERGE_TARGET", "Choose a different existing complaint");
    if (!(survivor.status === "Submitted" || survivor.status === "Triaged" || survivor.status === "Assigned" || survivor.status === "InProgress")) {
      throw new AppError(409, "INVALID_MERGE_TARGET", "The surviving complaint must still be open");
    }
    if (!duplicate.ownedByCcm && duplicate.componentId !== survivor.componentId) {
      throw new AppError(400, "CROSS_COMPONENT_MERGE_REQUIRES_CCM", "Only CCM can merge complaints from different components");
    }
    const duplicateRecord = await tx.complaint.findUniqueOrThrow({
      where: { id: duplicate.id },
      select: {
        flaggedAlreadyRaised: true,
        participants: { where: { kind: "complainer" }, take: 1, select: { userId: true, isAnonymous: true } },
      },
    });
    if (duplicateRecord.flaggedAlreadyRaised && duplicateRecord.participants[0]) {
      const complainer = duplicateRecord.participants[0];
      const existing = await tx.complaintParticipant.findUnique({ where: { complaintId_userId: { complaintId: survivor.id, userId: complainer.userId } }, select: { id: true } });
      if (!existing) {
        const cosigner = await tx.complaintParticipant.create({
          data: { complaintId: survivor.id, userId: complainer.userId, kind: "cosigner", isAnonymous: complainer.isAnonymous },
          select: { id: true },
        });
        if (complainer.isAnonymous) {
          await tx.identityRevealGrant.create({ data: { participantId: cosigner.id, status: "pending" } });
        }
      }
    }
    const now = new Date();
    const changed = await tx.complaint.updateMany({
      where: { id: duplicate.id, status: duplicate.status, ownerUserId: duplicate.ownerUserId },
      data: { status: "MergedDuplicate", mergedIntoId: survivor.id, closedAt: now },
    });
    if (changed.count !== 1) throw new AppError(409, "COMPLAINT_CHANGED", "The complaint changed. Refresh and try again.");
    await tx.complaintTimelineEvent.create({ data: {
      complaintId: duplicate.id,
      actorId: user.id,
      actorRole: actorRole(user, duplicate),
      type: "merged",
      fromValue: duplicate.status,
      toValue: "MergedDuplicate",
      note: `Merged into ${survivor.trackingId}`,
    } });
    await tx.complaintTimelineEvent.create({ data: {
      complaintId: survivor.id,
      actorId: user.id,
      actorRole: actorRole(user, duplicate),
      type: "duplicate_merged",
      note: `Duplicate ${duplicate.trackingId} was merged into this complaint.`,
    } });
    return { mergedIntoTrackingId: survivor.trackingId };
  }, { timeout: 8_000, isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  return { status: "Merged (duplicate)" as const, ...result };
}

export async function escalateComplaint(user: SessionUser, trackingId: string) {
  const result = await prisma.$transaction(async (tx) => {
    const complaint = await loadOwnerContext(tx, user, trackingId);
    assertOpen(complaint);
    if (!complaint.ownerComponentId || !complaint.ownerUserId) throw new AppError(409, "ESCALATION_AT_TOP", "This complaint is already at the top of the hierarchy");
    const current = await tx.component.findUnique({ where: { id: complaint.ownerComponentId }, select: { parentComponentId: true } });
    if (!current?.parentComponentId) throw escalationAtTop();
    const parent = await tx.component.findUnique({ where: { id: current.parentComponentId }, select: { id: true, name: true } });
    if (!parent) throw new AppError(409, "ESCALATION_AT_TOP", "No higher component is available");
    const senior = await seniorResolver(tx, parent.id);
    await clearAssignments(tx, complaint.id);
    await tx.complaintViewer.deleteMany({ where: { complaintId: complaint.id, reason: { in: ["shared", "escalated_from"] } } });
    await tx.complaintViewer.create({ data: { complaintId: complaint.id, userId: complaint.ownerUserId, reason: "escalated_from" } });
    await resetIdentityGrant(tx, complaint);
    const updated = await tx.complaint.updateMany({
      where: { id: complaint.id, status: complaint.status, ownerUserId: complaint.ownerUserId },
      data: { componentId: parent.id, ownerComponentId: parent.id, ownerUserId: senior.userId, ownedByCcm: false, status: "Triaged" },
    });
    if (updated.count !== 1) throw new AppError(409, "COMPLAINT_CHANGED", "The complaint changed. Refresh and try again.");
    await appendTimeline(tx, { complaintId: complaint.id, userId: user.id, actorRole: actorRole(user, complaint), type: "escalated", fromValue: complaint.ownerComponentId, toValue: parent.id, note: `Escalated to ${parent.name}` });
    await recordAnalytics(tx, "complaint_escalated", { category: complaint.category });
    return { complaintId: complaint.id, recipients: [...await getParticipantIds(tx, complaint.id), senior.userId], anonymous: complaint.isAnonymous };
  }, { timeout: 8_000, isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  await notifyAfterCommit(result.complaintId, result.recipients, "complaint_escalated");
  if (result.anonymous) {
    const participants = await prisma.complaintParticipant.findMany({ where: { complaintId: result.complaintId }, select: { userId: true } });
    await notifyAfterCommit(result.complaintId, participants.map(({ userId }) => userId), "identity_reselection_required");
  }
  const { complaintId: _complaintId, recipients: _recipients, anonymous: _anonymous, ...response } = result;
  return response;
}

export function escalationAtTop() {
  return new AppError(409, "ESCALATION_AT_TOP", "This complaint is already at the top of the hierarchy");
}

export async function shareComplaint(user: SessionUser, trackingId: string, input: unknown) {
  const parsed = shareComplaintRequestSchema.safeParse(input);
  if (!parsed.success) failPayload("Select one or more additional components");
  const result = await prisma.$transaction(async (tx) => {
    const complaint = await loadOwnerContext(tx, user, trackingId);
    assertOpen(complaint);
    if (complaint.status !== "Triaged" && complaint.status !== "Assigned") {
      throw new AppError(409, "INVALID_SHARE_STATUS", "Share + Subtasks is available while the case is Triaged or Assigned");
    }
    if (!complaint.componentId) throw new AppError(409, "NO_COMPONENT", "Route the complaint to a component before sharing it");
    if (new Set(parsed.data.componentIds).size !== parsed.data.componentIds.length ||
      parsed.data.componentIds.some((id) => id === complaint.componentId || complaint.taskComponentIds.includes(id))) {
      failPayload("Choose only components that are not already involved in this complaint");
    }
    const ids = [...new Set([complaint.componentId, ...complaint.taskComponentIds, ...parsed.data.componentIds])];
    const components = await Promise.all(ids.map((id) => validateShareComponent(tx, id)));
    const componentOwners = await Promise.all(components.map(async (component) => ({ component, senior: await seniorResolver(tx, component.id) })));
    const highestRank = Math.max(...components.map((component) => component.rankLevel));
    const highest = componentOwners.filter(({ component }) => component.rankLevel === highestRank);
    if (highest.length !== 1) throw new AppError(409, "OWNER_RANK_TIE", "The involved components have a rank tie. Ask an administrator to resolve it.");
    const owner = highest[0]!.senior;
    const now = new Date();
    await clearAssignments(tx, complaint.id);
    await tx.complaintTask.createMany({ data: componentOwners.map(({ component, senior }) => ({ complaintId: complaint.id, componentId: component.id, assignedResolverId: senior.userId, status: "Assigned", dueDate: complaint.dueDate })) });
    await tx.complaintViewer.deleteMany({ where: { complaintId: complaint.id, reason: { in: ["shared", "escalated_from"] } } });
    const viewers = await tx.componentMember.findMany({ where: { componentId: { in: ids }, user: { isActive: true } }, select: { userId: true } });
    await tx.complaintViewer.createMany({ data: [...new Set(viewers.map(({ userId }) => userId))].filter((id) => id !== owner.userId).map((userId) => ({ complaintId: complaint.id, userId, reason: "shared" as const })) });
    await resetIdentityGrant(tx, complaint);
    const updated = await tx.complaint.updateMany({
      where: { id: complaint.id, status: complaint.status, ownerUserId: complaint.ownerUserId },
      data: { componentId: owner ? highest[0]!.component.id : complaint.componentId, ownerComponentId: highest[0]!.component.id, ownerUserId: owner.userId, ownedByCcm: false, status: "Assigned", updatedAt: now },
    });
    if (updated.count !== 1) throw new AppError(409, "COMPLAINT_CHANGED", "The complaint changed. Refresh and try again.");
    await appendTimeline(tx, { complaintId: complaint.id, userId: user.id, actorRole: actorRole(user, complaint), type: "shared", fromValue: complaint.componentId, toValue: ids.join(","), note: `Shared with ${components.filter((component) => component.id !== complaint.componentId).map(({ name }) => name).join(", ")}` });
    await recordAnalytics(tx, "complaint_shared", { component_count: components.length });
    return { complaintId: complaint.id, recipients: [...await getParticipantIds(tx, complaint.id), ...componentOwners.map(({ senior }) => senior.userId)], anonymous: complaint.isAnonymous };
  }, { timeout: 8_000, isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  await notifyAfterCommit(result.complaintId, result.recipients, "complaint_shared");
  if (result.anonymous) {
    const participants = await prisma.complaintParticipant.findMany({ where: { complaintId: result.complaintId }, select: { userId: true } });
    await notifyAfterCommit(result.complaintId, participants.map(({ userId }) => userId), "identity_reselection_required");
  }
  const { complaintId: _complaintId, recipients: _recipients, anonymous: _anonymous, ...response } = result;
  return response;
}
