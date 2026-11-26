import { randomBytes } from "node:crypto";
import {
  ALLOWED_ATTACHMENT_TYPES,
  ATTACHMENT_LIMITS,
  complaintSubmissionSchema,
  complaintSubmissionResponseSchema,
  isComponentSelectableForStudent,
} from "@cmp3/shared";
import { Prisma } from "@prisma/client";
import { prisma } from "../db/client.js";
import { AppError } from "../middleware/errors.js";
import type { SessionUser } from "../types/auth.js";

const componentLookup = {
  id: true,
  name: true,
  parentComponentId: true,
  layer: { select: { name: true } },
  _count: { select: { children: true } },
} satisfies Prisma.ComponentSelect;

function newTrackingId(): string {
  return `CMP-${Date.now().toString(36).toUpperCase()}-${randomBytes(4).toString("hex").toUpperCase()}`;
}

function isRetryableTransactionError(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034";
}

export async function getSelectableComponents(user: SessionUser, category: "Academic" | "Administration") {
  const components = await prisma.component.findMany({
    where: {
      layer: { name: category },
      members: { some: { memberRole: "senior_resolver", user: { isActive: true } } },
    },
    select: componentLookup,
    orderBy: { name: "asc" },
  });
  const selectable = components.filter((component) => isComponentSelectableForStudent(category, {
    id: component.id,
    layerName: component.layer.name,
    parentComponentId: component.parentComponentId,
    childCount: component._count.children,
  }, {
    departmentComponentId: user.department?.id ?? null,
    facultyComponentId: user.faculty?.id ?? null,
  }));
  return {
    departmentComponentId: user.department?.id ?? null,
    components: selectable.map(({ id, name }) => ({ id, name })),
  };
}

export async function getComponentResolvers(user: SessionUser, componentId: string) {
  const component = await prisma.component.findUnique({ where: { id: componentId }, select: {
    ...componentLookup,
    members: {
      where: { user: { isActive: true } },
      select: { title: true, user: { select: { id: true, name: true } } },
      orderBy: [{ memberRole: "asc" }, { user: { name: "asc" } }],
    },
  } });
  if (!component || !isComponentSelectableForStudent(component.layer.name as "Academic" | "Administration", {
    id: component.id,
    layerName: component.layer.name,
    parentComponentId: component.parentComponentId,
    childCount: component._count.children,
  }, {
    departmentComponentId: user.department?.id ?? null,
    facultyComponentId: user.faculty?.id ?? null,
  })) {
    throw new AppError(404, "COMPONENT_NOT_FOUND", "The component is unavailable");
  }
  return {
    componentId: component.id,
    resolvers: component.members.map(({ user: resolver, title }) => ({ id: resolver.id, name: resolver.name, title })),
  };
}

export async function submitComplaint(user: SessionUser, input: unknown) {
  const parsed = complaintSubmissionSchema.safeParse(input);
  if (!parsed.success) throw new AppError(400, "INVALID_SUBMISSION", "Check the required fields and try again");
  const submission = parsed.data;
  const needsComponent = submission.category !== "Not sure";
  if (needsComponent !== Boolean(submission.componentId)) {
    throw new AppError(400, "INVALID_COMPONENT", "Choose a component for Academic or Administration complaints");
  }
  if (submission.isAnonymous && !submission.anonymityAcknowledged) {
    throw new AppError(400, "ANONYMITY_ACK_REQUIRED", "Confirm how your identity will be shared");
  }
  if (submission.category === "Not sure" && submission.identityResolverId) {
    throw new AppError(400, "INVALID_RESOLVER", "Choose a resolver after CCM routes this complaint");
  }
  if (!submission.isAnonymous && submission.identityResolverId) {
    throw new AppError(400, "INVALID_RESOLVER", "A named complaint does not need an identity grant");
  }
  if (submission.isAnonymous && needsComponent && !submission.identityResolverId) {
    throw new AppError(400, "INVALID_RESOLVER", "Choose one resolver who may see your identity");
  }
  if (new Set(submission.attachmentIds).size !== submission.attachmentIds.length) {
    throw new AppError(400, "INVALID_ATTACHMENTS", "Each attachment can only be added once");
  }

  let component: (Prisma.ComponentGetPayload<{ select: typeof componentLookup }> & { ownerUserId: string }) | null = null;
  if (submission.componentId && (submission.category === "Academic" || submission.category === "Administration")) {
    const record = await prisma.component.findUnique({ where: { id: submission.componentId }, select: {
      ...componentLookup,
      members: {
        where: { memberRole: "senior_resolver", user: { isActive: true } },
        select: { userId: true },
        take: 1,
      },
    } });
    if (!record || !isComponentSelectableForStudent(submission.category, {
      id: record.id,
      layerName: record.layer.name,
      parentComponentId: record.parentComponentId,
      childCount: record._count.children,
    }, {
      departmentComponentId: user.department?.id ?? null,
      facultyComponentId: user.faculty?.id ?? null,
    })) {
      throw new AppError(403, "COMPONENT_NOT_ALLOWED", "You cannot submit to this component");
    }
    const ownerUserId = record.members[0]?.userId;
    if (!ownerUserId) throw new AppError(409, "COMPONENT_UNAVAILABLE", "This component has no active Senior Resolver");
    component = { ...record, ownerUserId };
  }

  if (submission.isAnonymous && submission.identityResolverId && component) {
    const resolver = await prisma.componentMember.findFirst({
      where: { componentId: component.id, userId: submission.identityResolverId, user: { isActive: true } },
      select: { id: true },
    });
    if (!resolver) throw new AppError(400, "INVALID_RESOLVER", "Choose an active resolver from the selected component");
  }

  const ccmUsers = submission.category === "Not sure"
    ? await prisma.user.findMany({ where: { systemRole: "ccm", isActive: true }, select: { id: true } })
    : [];
  if (submission.category === "Not sure" && ccmUsers.length === 0) {
    throw new AppError(503, "CCM_UNAVAILABLE", "The CCM queue is not available right now");
  }

  const attachments = submission.attachmentIds.length ? await prisma.attachment.findMany({
    where: { id: { in: submission.attachmentIds }, uploadedBy: user.id, complaintId: null, status: "uploaded" },
    select: { id: true, mimeType: true, sizeBytes: true },
  }) : [];
  if (attachments.length !== submission.attachmentIds.length || attachments.some((attachment) =>
    !(ALLOWED_ATTACHMENT_TYPES as readonly string[]).includes(attachment.mimeType) ||
    attachment.sizeBytes <= 0 || attachment.sizeBytes > ATTACHMENT_LIMITS.maxSizeBytes
  )) {
    throw new AppError(400, "INVALID_ATTACHMENTS", "One or more uploaded files are unavailable or invalid");
  }

  const now = new Date();
  const trackingId = newTrackingId();
  let saved: { id: string; trackingId: string; status: "Submitted"; category: "Academic" | "Administration" | "Not sure"; componentId: string | null; createdAt: Date } | null = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      saved = await prisma.$transaction(async (tx) => {
        const complaint = await tx.complaint.create({
          data: {
            trackingId,
            category: submission.category === "Not sure" ? "NotSure" : submission.category,
            originalComponentId: component?.id ?? null,
            componentId: component?.id ?? null,
            description: submission.description,
            priorityHint: submission.priorityHint ?? null,
            status: "Submitted",
            ownerUserId: component?.ownerUserId ?? null,
            ownerComponentId: component?.id ?? null,
            ownedByCcm: submission.category === "Not sure",
            isAnonymous: submission.isAnonymous,
            publicOptIn: submission.publicOptIn,
            flaggedAlreadyRaised: submission.flaggedAlreadyRaised,
          },
          select: { id: true, trackingId: true, status: true, category: true, componentId: true, createdAt: true },
        });
        const participant = await tx.complaintParticipant.create({
          data: { complaintId: complaint.id, userId: user.id, kind: "complainer", isAnonymous: submission.isAnonymous },
          select: { id: true },
        });
        if (submission.isAnonymous) {
          await tx.identityRevealGrant.create({ data: {
            participantId: participant.id,
            resolverUserId: component ? submission.identityResolverId : null,
            status: component ? "granted" : "pending",
          } });
        }
        if (submission.attachmentIds.length) {
          const attached = await tx.attachment.updateMany({
            where: {
              id: { in: submission.attachmentIds },
              uploadedBy: user.id,
              complaintId: null,
              status: "uploaded",
              mimeType: { in: [...ALLOWED_ATTACHMENT_TYPES] },
              sizeBytes: { gt: 0, lte: ATTACHMENT_LIMITS.maxSizeBytes },
            },
            data: { complaintId: complaint.id, status: "attached" },
          });
          if (attached.count !== submission.attachmentIds.length) throw new AppError(409, "ATTACHMENTS_CHANGED", "An attachment has already been used");
        }
        await tx.complaintTimelineEvent.create({ data: {
          complaintId: complaint.id,
          type: "status_changed",
          actorId: user.id,
          actorRole: "Complainer",
          fromValue: null,
          toValue: "Submitted",
        } });
        await tx.analyticsEvent.createMany({ data: [
          { name: "complaint_submitted", properties: { category: submission.category, attachment_count: submission.attachmentIds.length } },
          { name: "complaint_routed", properties: { method: component ? "direct" : "ccm" } },
          ...(submission.flaggedAlreadyRaised ? [{ name: "duplicate_flagged", properties: { category: submission.category } }] : []),
        ] });
        return {
          ...complaint,
          status: "Submitted" as const,
          category: submission.category,
        };
      }, { timeout: 5_000, isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
      break;
    } catch (error) {
      if (attempt === 0 && isRetryableTransactionError(error)) continue;
      throw error;
    }
  }
  if (!saved) throw new AppError(503, "SUBMISSION_FAILED", "The complaint could not be saved. Try again.");

  const recipients = new Set([user.id, ...(component ? [component.ownerUserId] : ccmUsers.map((ccm) => ccm.id))]);
  try {
    await prisma.notification.createMany({
      data: [...recipients].map((userId) => ({ userId, complaintId: saved!.id, type: "complaint_submitted" })),
    });
  } catch {
    // Notification delivery is best-effort after the complaint commit.
    console.error("Complaint submission notification creation failed");
  }

  return complaintSubmissionResponseSchema.parse({
    id: saved.id,
    trackingId: saved.trackingId,
    status: "Submitted",
    category: saved.category,
    componentId: saved.componentId,
    createdAt: saved.createdAt.toISOString(),
  });
}
