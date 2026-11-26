import { COMPLAINT_STATUS, ccmTriageRequestSchema, dueDateFromPriority } from "@cmp3/shared";
import { prisma } from "../db/client.js";
import { AppError } from "../middleware/errors.js";
import type { SessionUser } from "../types/auth.js";

const mergeableStatuses = ["Submitted", "Triaged", "Assigned", "InProgress"] as const;

function assertCcm(user: SessionUser) {
  if (user.systemRole !== "ccm") throw new AppError(403, "FORBIDDEN", "Only CCM members can access this queue");
}

function caseTitle(description: string): string {
  const firstLine = description.trim().split(/[\n.!?]/, 1)[0]?.trim() ?? "Complaint details";
  return firstLine.length > 157 ? `${firstLine.slice(0, 157).trimEnd()}…` : firstLine || "Complaint details";
}

function mapStatus(status: string) {
  return status === "InProgress" ? COMPLAINT_STATUS.IN_PROGRESS
    : status === "NeedsInfoFromStudent" ? COMPLAINT_STATUS.NEEDS_INFO
      : status === "ResolutionProposed" ? COMPLAINT_STATUS.RESOLUTION_PROPOSED
        : status === "MergedDuplicate" ? COMPLAINT_STATUS.MERGED : status;
}

async function cosignerCounts(complaintIds: string[]) {
  const rows = await prisma.complaintParticipant.groupBy({
    by: ["complaintId"],
    where: { complaintId: { in: complaintIds }, kind: "cosigner" },
    _count: { _all: true },
  });
  return new Map(rows.map((row) => [row.complaintId, row._count._all]));
}

export async function getCcmQueue(user: SessionUser) {
  assertCcm(user);
  const [rows, components] = await prisma.$transaction([
    prisma.complaint.findMany({
      where: { ownedByCcm: true, status: { notIn: ["Closed", "MergedDuplicate"] } },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: { id: true, trackingId: true, description: true, status: true, priority: true, dueDate: true, flaggedAlreadyRaised: true, createdAt: true, updatedAt: true },
    }),
    prisma.component.findMany({
      where: { layer: { name: { in: ["Academic", "Administration"] } }, members: { some: { memberRole: "senior_resolver", user: { isActive: true } } } },
      orderBy: [{ layer: { name: "asc" } }, { rankLevel: "desc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        layer: { select: { name: true } },
        members: {
          where: { memberRole: "senior_resolver", user: { isActive: true } },
          select: { title: true },
          take: 1,
        },
      },
    }),
  ]);
  const counts = await cosignerCounts(rows.map((row) => row.id));
  return {
    items: rows.map((row) => ({
      id: row.id,
      trackingId: row.trackingId,
      title: caseTitle(row.description),
      description: row.description,
      status: mapStatus(row.status),
      priority: row.priority,
      dueDate: row.dueDate?.toISOString() ?? null,
      flaggedAlreadyRaised: row.flaggedAlreadyRaised,
      coSignerCount: counts.get(row.id) ?? 0,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    })),
    components: components.flatMap((component) => {
      const seniorResolverTitle = component.members[0]?.title;
      return seniorResolverTitle ? [{
        id: component.id,
        name: component.name,
        category: component.layer.name as "Academic" | "Administration",
        seniorResolverTitle,
      }] : [];
    }),
  };
}

export async function getCcmMergeCandidates(user: SessionUser, trackingId: string) {
  assertCcm(user);
  const source = await prisma.complaint.findUnique({ where: { trackingId }, select: { id: true, ownedByCcm: true, status: true } });
  if (!source?.ownedByCcm || !mergeableStatuses.includes(source.status as (typeof mergeableStatuses)[number])) {
    throw new AppError(404, "COMPLAINT_NOT_FOUND", "The complaint is unavailable");
  }
  const rows = await prisma.complaint.findMany({
    where: { id: { not: source.id }, status: { in: [...mergeableStatuses] } },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 100,
    select: { id: true, trackingId: true, description: true, status: true, component: { select: { name: true } }, ownedByCcm: true },
  });
  const counts = await cosignerCounts(rows.map((row) => row.id));
  return { items: rows.map((row) => ({
    id: row.id,
    trackingId: row.trackingId,
    title: caseTitle(row.description),
    component: row.component?.name ?? (row.ownedByCcm ? "CCM queue" : "Unrouted"),
    status: mapStatus(row.status),
    coSignerCount: counts.get(row.id) ?? 0,
  })) };
}

export async function getCcmRoutedMetadata(user: SessionUser) {
  assertCcm(user);
  const rows = await prisma.complaint.findMany({
    where: { viewers: { some: { userId: user.id, reason: "ccm_routing_metadata" } } },
    orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
    select: {
      trackingId: true,
      status: true,
      priority: true,
      dueDate: true,
      createdAt: true,
      updatedAt: true,
      component: { select: { name: true } },
    },
  });
  return { items: rows.flatMap((row) => row.component ? [{
    trackingId: row.trackingId,
    destination: row.component.name,
    status: mapStatus(row.status),
    priority: row.priority,
    dueDate: row.dueDate?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }] : []) };
}

export async function setCcmPriority(user: SessionUser, trackingId: string, input: unknown) {
  assertCcm(user);
  const parsed = ccmTriageRequestSchema.safeParse(input);
  if (!parsed.success) throw new AppError(400, "INVALID_PRIORITY", "Choose a valid priority");
  const result = await prisma.$transaction(async (tx) => {
    const complaint = await tx.complaint.findUnique({
      where: { trackingId },
      select: { id: true, status: true, priority: true, dueDate: true, ownedByCcm: true },
    });
    if (!complaint?.ownedByCcm) throw new AppError(404, "COMPLAINT_NOT_FOUND", "The complaint is unavailable");
    if (complaint.status !== "Submitted" && complaint.status !== "Triaged") {
      throw new AppError(409, "INVALID_TRIAGE_STATUS", "Priority can only be set during CCM triage");
    }
    const now = new Date();
    const dueDate = dueDateFromPriority(parsed.data.priority, now);
    const status = complaint.status === "Submitted" ? "Triaged" : complaint.status;
    const changed = await tx.complaint.updateMany({
      where: { id: complaint.id, status: complaint.status, ownedByCcm: true },
      data: { status, priority: parsed.data.priority, dueDate },
    });
    if (changed.count !== 1) throw new AppError(409, "COMPLAINT_CHANGED", "The complaint changed. Refresh and try again.");
    if (status !== complaint.status) {
      await tx.complaintTimelineEvent.create({ data: { complaintId: complaint.id, actorId: user.id, actorRole: "CCM member", type: "status_changed", fromValue: complaint.status, toValue: status } });
      await tx.analyticsEvent.create({ data: { name: "complaint_status_changed", properties: { from: complaint.status, to: status } } });
    }
    if (complaint.priority !== parsed.data.priority) {
      await tx.complaintTimelineEvent.create({ data: { complaintId: complaint.id, actorId: user.id, actorRole: "CCM member", type: "priority_changed", fromValue: complaint.priority, toValue: parsed.data.priority } });
    }
    return { status, priority: parsed.data.priority, dueDate };
  }, { timeout: 5_000, isolationLevel: "Serializable" });
  return { status: mapStatus(result.status), priority: result.priority, dueDate: result.dueDate.toISOString() };
}
