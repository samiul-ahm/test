import { Prisma, type ComplaintStatus as DbComplaintStatus, type ComplaintTaskStatus } from "@prisma/client";
import {
  ALLOWED_TRANSITIONS,
  COMPLAINT_STATUS,
  complaintTransitionRequestSchema,
  complaintRemarkRequestSchema,
  dueDateFromPriority,
  type ComplaintRole,
  type ComplaintStatus,
} from "@cmp3/shared";
import { prisma } from "../db/client.js";
import { AppError } from "../middleware/errors.js";
import type { SessionUser } from "../types/auth.js";
import { resolveComplaintAccess } from "./access.js";

const dbToStatus: Record<DbComplaintStatus, ComplaintStatus> = {
  Submitted: "Submitted",
  Triaged: "Triaged",
  Assigned: "Assigned",
  InProgress: "In progress",
  NeedsInfoFromStudent: "Needs info from student",
  ResolutionProposed: "Resolution proposed",
  Closed: "Closed",
  MergedDuplicate: "Merged (duplicate)",
  Reopened: "Reopened",
  Appealed: "Appealed",
};

const statusToDb: Record<ComplaintStatus, DbComplaintStatus> = {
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

function transitionRules(from: ComplaintStatus, to: ComplaintStatus) {
  if (to === COMPLAINT_STATUS.ASSIGNED) return [];
  return ALLOWED_TRANSITIONS.filter((rule) => !rule.action && rule.from.includes(from) && rule.to === to &&
    to !== COMPLAINT_STATUS.MERGED && to !== COMPLAINT_STATUS.REOPENED && to !== COMPLAINT_STATUS.APPEALED);
}

export function authorizeComplaintTransition(from: ComplaintStatus, to: ComplaintStatus, roles: string[]): ComplaintRole {
  const rules = transitionRules(from, to);
  if (!rules.length) throw new AppError(409, "INVALID_TRANSITION", "This status change is not allowed");
  const actorRole = rules.flatMap((rule) => rule.roles).find((role) => roles.includes(role));
  if (!actorRole) throw new AppError(403, "FORBIDDEN", "You cannot make this status change");
  return actorRole;
}

function assertPayload(isValid: boolean, message: string): asserts isValid {
  if (!isValid) throw new AppError(400, "INVALID_TRANSITION_PAYLOAD", message);
}

export function validateTransitionPayload(
  from: ComplaintStatus,
  to: ComplaintStatus,
  payload: { priority?: string; outcome?: "Resolved" | "Rejected"; resolutionText?: string; reason?: string; message?: string },
  resumeStatus: ComplaintStatus | null,
): void {
  if (from === COMPLAINT_STATUS.NEEDS_INFO) {
    if (!resumeStatus || to !== resumeStatus) throw new AppError(409, "INVALID_RESUME_STATUS", "The case cannot resume to that status");
    assertPayload(Boolean(payload.message), "Write a reply before sending it");
  }
  if (from === COMPLAINT_STATUS.SUBMITTED && to === COMPLAINT_STATUS.TRIAGED) {
    assertPayload(Boolean(payload.priority), "Choose a priority during triage");
  }
  if ((from === COMPLAINT_STATUS.REOPENED || from === COMPLAINT_STATUS.APPEALED) &&
    (to === COMPLAINT_STATUS.ASSIGNED || to === COMPLAINT_STATUS.IN_PROGRESS)) {
    assertPayload(Boolean(payload.priority), "Choose a priority before resuming this case");
  }
  if (to === COMPLAINT_STATUS.NEEDS_INFO || (to === COMPLAINT_STATUS.IN_PROGRESS && from === COMPLAINT_STATUS.RESOLUTION_PROPOSED)) {
    assertPayload(Boolean(payload.message || payload.reason), "Add a note explaining this action");
  }
  if (to === COMPLAINT_STATUS.RESOLUTION_PROPOSED) {
    assertPayload(Boolean(payload.resolutionText), "Describe the proposed resolution");
  }
  const closingSubmitted = from === COMPLAINT_STATUS.SUBMITTED && to === COMPLAINT_STATUS.CLOSED;
  if (to === COMPLAINT_STATUS.CLOSED) {
    const outcome = closingSubmitted ? "Rejected" : payload.outcome;
    assertPayload(Boolean(outcome), "Choose the case outcome");
    if (outcome === "Rejected") assertPayload(Boolean(payload.reason), "Write a reason for rejecting the complaint");
    if (outcome === "Resolved") assertPayload(Boolean(payload.resolutionText), "Write the resolution before closing the case");
  }
}

export function deriveComplaintStatus(statuses: ComplaintTaskStatus[]): DbComplaintStatus {
  if (statuses.length > 0 && statuses.every((status) => status === "ResolutionProposed")) return "ResolutionProposed";
  if (statuses.some((status) => status === "Assigned")) return "Assigned";
  return statuses.length > 0 ? "InProgress" : "Assigned";
}

export async function applyComplaintTransition(user: SessionUser, trackingId: string, input: unknown) {
  const parsed = complaintTransitionRequestSchema.safeParse(input);
  if (!parsed.success) throw new AppError(400, "INVALID_TRANSITION", "Check the action details and try again");
  const { to, payload } = parsed.data;

  const result = await prisma.$transaction(async (tx) => {
    const complaint = await tx.complaint.findUnique({
      where: { trackingId },
      select: {
        id: true,
        status: true,
        priority: true,
        dueDate: true,
        outcome: true,
        resolutionText: true,
        resolutionReason: true,
        resumeStatus: true,
        ownerUserId: true,
        tasks: { select: { id: true, status: true, assignedResolverId: true } },
      },
    });
    if (!complaint) throw new AppError(404, "COMPLAINT_NOT_FOUND", "The complaint is unavailable");
    const access = await resolveComplaintAccess(user, complaint.id, tx);
    const from = dbToStatus[complaint.status];
    const actorRole = authorizeComplaintTransition(from, to, access.roles);
    if (from === COMPLAINT_STATUS.NEEDS_INFO) {
      if (!access.roles.includes("Complainer")) throw new AppError(403, "FORBIDDEN", "Only a complaint participant can reply");
    }
    validateTransitionPayload(from, to, payload, complaint.resumeStatus ? dbToStatus[complaint.resumeStatus] : null);
    const closingSubmitted = from === COMPLAINT_STATUS.SUBMITTED && to === COMPLAINT_STATUS.CLOSED;

    const now = new Date();
    let statusAfter = to;
    const taskWrites: { id: string; expected: ComplaintTaskStatus; next: ComplaintTaskStatus }[] = [];
    if (actorRole === "Assigned Resolver" && (to === COMPLAINT_STATUS.IN_PROGRESS || to === COMPLAINT_STATUS.RESOLUTION_PROPOSED)) {
      const selectedTask = payload.taskId && complaint.tasks.find((task) => task.id === payload.taskId && task.assignedResolverId === user.id);
      if (!selectedTask || !access.canWriteTask(selectedTask.id)) throw new AppError(403, "FORBIDDEN", "Choose a task assigned to you");
      const expected: ComplaintTaskStatus = to === COMPLAINT_STATUS.IN_PROGRESS ? "Assigned" : "InProgress";
      if (selectedTask.status !== expected) throw new AppError(409, "TASK_STATUS_CHANGED", "This task has already changed");
      taskWrites.push({ id: selectedTask.id, expected, next: to === COMPLAINT_STATUS.IN_PROGRESS ? "InProgress" : "ResolutionProposed" });
      const nextStatuses = complaint.tasks.map((task) => task.id === selectedTask.id ? taskWrites[0]!.next : task.status);
      statusAfter = dbToStatus[deriveComplaintStatus(nextStatuses)];
    } else if (payload.taskId) {
      throw new AppError(400, "INVALID_TRANSITION_PAYLOAD", "This action does not apply to a task");
    }

    if (actorRole === "Owner" && to === COMPLAINT_STATUS.RESOLUTION_PROPOSED && complaint.tasks.length > 0) {
      throw new AppError(409, "TASKS_REQUIRE_RESOLVERS", "Assigned tasks must be proposed by their resolvers before the Owner can review the case");
    }

    const reworkTaskIds = from === COMPLAINT_STATUS.RESOLUTION_PROPOSED && to === COMPLAINT_STATUS.IN_PROGRESS
      ? complaint.tasks.filter((task) => task.status === "ResolutionProposed").map((task) => task.id)
      : [];

    for (const taskWrite of taskWrites) {
      const changed = await tx.complaintTask.updateMany({
        where: { id: taskWrite.id, complaintId: complaint.id, status: taskWrite.expected, assignedResolverId: user.id },
        data: { status: taskWrite.next },
      });
      if (changed.count !== 1) throw new AppError(409, "TASK_STATUS_CHANGED", "This task has already changed");
    }

    if (reworkTaskIds.length) {
      const reset = await tx.complaintTask.updateMany({
        where: { complaintId: complaint.id, id: { in: reworkTaskIds }, status: "ResolutionProposed" },
        data: { status: "InProgress" },
      });
      if (reset.count !== reworkTaskIds.length) throw new AppError(409, "TASK_STATUS_CHANGED", "A task changed while rework was being requested. Refresh and try again.");
    }

    const priority = payload.priority ?? complaint.priority;
    const priorityChanged = Boolean(payload.priority && payload.priority !== complaint.priority);
    const dueDate = priorityChanged && payload.priority ? dueDateFromPriority(payload.priority, now) : complaint.dueDate;
    if (priorityChanged) {
      await tx.complaintTask.updateMany({ where: { complaintId: complaint.id }, data: { dueDate } });
    }
    const outcome = to === COMPLAINT_STATUS.CLOSED ? (closingSubmitted ? "Rejected" : payload.outcome ?? null) : complaint.outcome;
    const resolutionText = to === COMPLAINT_STATUS.CLOSED && outcome === "Resolved" ? payload.resolutionText! : complaint.resolutionText;
    const resolutionReason = to === COMPLAINT_STATUS.CLOSED && outcome === "Rejected" ? payload.reason! : complaint.resolutionReason;
    const resumeStatus = to === COMPLAINT_STATUS.NEEDS_INFO
      ? complaint.status === "Submitted" ? "Triaged" : complaint.status
      : from === COMPLAINT_STATUS.NEEDS_INFO ? null : complaint.resumeStatus;
    const actualDbStatus = statusToDb[statusAfter];
    const changed = await tx.complaint.updateMany({
      where: { id: complaint.id, status: complaint.status },
      data: {
        status: actualDbStatus,
        priority,
        dueDate,
        outcome: outcome as "Resolved" | "Rejected" | null,
        resolutionText,
        resolutionReason,
        resumeStatus,
        ...(to === COMPLAINT_STATUS.CLOSED ? { closedAt: now } : {}),
      },
    });
    if (changed.count !== 1) throw new AppError(409, "COMPLAINT_STATUS_CHANGED", "The complaint changed. Refresh and try again.");

    if (from === COMPLAINT_STATUS.NEEDS_INFO) {
      await tx.complaintRemark.create({ data: { complaintId: complaint.id, authorId: user.id, body: payload.message! } });
    }
    if (to === COMPLAINT_STATUS.RESOLUTION_PROPOSED) {
      await tx.complaintRemark.create({ data: { complaintId: complaint.id, authorId: user.id, taskId: payload.taskId ?? null, body: payload.resolutionText! } });
    }
    const taskOnlyChange = statusAfter === from && taskWrites.length > 0;
    const taskEventType = taskWrites[0]?.next === "InProgress" ? "task_started" : "task_resolution_proposed";
    const note = taskOnlyChange ? (taskWrites[0]?.next === "InProgress" ? "Started assigned task" : "Proposed a resolution for assigned task")
      : to === COMPLAINT_STATUS.NEEDS_INFO ? payload.message
      : to === COMPLAINT_STATUS.IN_PROGRESS && from === COMPLAINT_STATUS.RESOLUTION_PROPOSED ? payload.reason ?? payload.message
        : to === COMPLAINT_STATUS.CLOSED && outcome === "Rejected" ? payload.reason : undefined;
    await tx.complaintTimelineEvent.create({ data: {
      complaintId: complaint.id,
      type: to === COMPLAINT_STATUS.CLOSED && outcome === "Resolved" ? "resolved"
        : taskOnlyChange ? taskEventType : "status_changed",
      actorId: user.id,
      actorRole: actorRole as ComplaintRole,
      fromValue: from,
      toValue: statusAfter,
      note: note ?? null,
    } });
    if (priorityChanged) {
      await tx.complaintTimelineEvent.create({ data: {
        complaintId: complaint.id,
        type: "priority_changed",
        actorId: user.id,
        actorRole: actorRole as ComplaintRole,
        fromValue: complaint.priority,
        toValue: priority,
      } });
    }
    await tx.analyticsEvent.createMany({ data: [
      ...(statusAfter !== from ? [{ name: "complaint_status_changed", properties: { from, to: statusAfter } }] : []),
      ...(taskOnlyChange ? [{ name: "complaint_task_updated", properties: { task_status: taskWrites[0]?.next } }] : []),
      ...(to === COMPLAINT_STATUS.CLOSED && outcome === "Resolved" ? [{ name: "complaint_resolved", properties: { outcome } }] : []),
    ] });

    return {
      complaintId: complaint.id,
      status: statusAfter,
      priority,
      dueDate: dueDate?.toISOString() ?? null,
      outcome,
      resolutionText,
      resolutionReason,
      notificationType: taskOnlyChange ? "complaint_task_updated" : "complaint_status_changed",
      recipientIds: [
        ...new Set([
          ...(await tx.complaintParticipant.findMany({ where: { complaintId: complaint.id }, select: { userId: true } })).map((participant) => participant.userId),
          ...(complaint.ownerUserId ? [complaint.ownerUserId] : []),
          ...(reworkTaskIds.length ? (await tx.complaintTask.findMany({ where: { complaintId: complaint.id, id: { in: reworkTaskIds } }, select: { assignedResolverId: true } })).flatMap((task) => task.assignedResolverId ? [task.assignedResolverId] : []) : []),
        ]),
      ],
    };
  }, { timeout: 5_000, isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

  try {
    await prisma.notification.createMany({
      data: result.recipientIds.map((userId) => ({ userId, complaintId: result.complaintId, type: result.notificationType })),
    });
  } catch {
    console.error("Complaint transition notification creation failed");
  }
  const { complaintId: _complaintId, recipientIds: _recipientIds, notificationType: _notificationType, ...response } = result;
  return response;
}

export async function addComplaintRemark(user: SessionUser, trackingId: string, input: unknown) {
  const parsed = complaintRemarkRequestSchema.safeParse(input);
  if (!parsed.success) throw new AppError(400, "INVALID_REMARK", "Write a remark and try again");
  return prisma.$transaction(async (tx) => {
    const complaint = await tx.complaint.findUnique({
      where: { trackingId },
      select: { id: true, status: true, tasks: { select: { id: true, status: true } } },
    });
    if (!complaint) throw new AppError(404, "COMPLAINT_NOT_FOUND", "The complaint is unavailable");
    const access = await resolveComplaintAccess(user, complaint.id, tx);
    const taskId = parsed.data.taskId;
    if (taskId) {
      const task = complaint.tasks.find((item) => item.id === taskId);
      if (!task || task.status !== "InProgress" || !access.canWriteTask(taskId)) {
        throw new AppError(403, "FORBIDDEN", "You cannot add a remark to this task");
      }
    } else if (!(access.canOwnerAct && complaint.status === "InProgress" && complaint.tasks.length === 0)) {
      throw new AppError(403, "FORBIDDEN", "You cannot add a case remark");
    }
    return tx.complaintRemark.create({
      data: { complaintId: complaint.id, taskId: taskId ?? null, authorId: user.id, body: parsed.data.body },
      select: { id: true, body: true, createdAt: true },
    }).then((remark) => ({ ...remark, createdAt: remark.createdAt.toISOString() }));
  }, { timeout: 5_000, isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}
