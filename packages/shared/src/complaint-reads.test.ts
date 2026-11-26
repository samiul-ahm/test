import { describe, expect, it } from "vitest";
import { complaintDetailResponseSchema, complaintListResponseSchema } from "./schemas.js";

const listResponse = {
  items: [{
    id: "123e4567-e89b-42d3-a456-426614174000",
    trackingId: "CMP-1",
    title: "Exam results delay",
    component: "CSE Department",
    componentId: "123e4567-e89b-42d3-a456-426614174001",
    category: "Academic",
    status: "Submitted",
    priority: null,
    ownerRole: "Chairman",
    ownerName: "Case Owner",
    ownerTitle: "Department Chair",
    ownerMemberRole: "senior_resolver",
    dueDate: null,
    overdue: false,
    createdAt: "2026-11-19T10:00:00.000Z",
    updatedAt: "2026-11-19T10:00:00.000Z",
  }],
  components: [{ id: "123e4567-e89b-42d3-a456-426614174001", name: "CSE Department" }],
  page: 1,
  pageSize: 20,
  total: 1,
};

const detailResponse = {
  id: "123e4567-e89b-42d3-a456-426614174000",
  trackingId: "CMP-1",
  componentId: "123e4567-e89b-42d3-a456-426614174001",
  title: "Exam results delay",
  description: "The results have not been released yet.",
  category: "Academic",
  component: "CSE Department",
  status: "Submitted",
  priority: null,
  ownerRole: "Chairman",
  ownerName: "Case Owner",
  ownerTitle: "Department Chair",
  ownerMemberRole: "senior_resolver",
  dueDate: null,
  overdue: false,
  outcome: null,
  resolutionText: null,
  resolutionReason: null,
  availableTransitions: [],
  canAddCaseRemark: false,
  canManageOwnership: false,
  createdAt: "2026-11-19T10:00:00.000Z",
  canRequestIdentity: false,
  mergedInto: null,
  timeline: [{
    id: "123e4567-e89b-42d3-a456-426614174002",
    type: "status_changed",
    actorRole: "Complainer",
    fromValue: null,
    toValue: "Submitted",
    note: null,
    createdAt: "2026-11-19T10:00:00.000Z",
  }],
  tasks: [],
  remarks: [],
  attachments: [],
};

describe("complaint read response privacy", () => {
  it("accepts a list response without actor ids or identity fields", () => {
    expect(complaintListResponseSchema.safeParse(listResponse).success).toBe(true);
  });

  it("rejects actor ids and identity fields in complaint list responses", () => {
    expect(complaintListResponseSchema.safeParse({ ...listResponse, actor_id: "internal" }).success).toBe(false);
    expect(complaintListResponseSchema.safeParse({ ...listResponse, items: [{ ...listResponse.items[0], email: "student@example.edu" }] }).success).toBe(false);
  });

  it("rejects actor ids and identity fields in detail and timeline responses", () => {
    expect(complaintDetailResponseSchema.safeParse(detailResponse).success).toBe(true);
    expect(complaintDetailResponseSchema.safeParse({ ...detailResponse, timeline: [{ ...detailResponse.timeline[0], actor_id: "internal" }] }).success).toBe(false);
    expect(complaintDetailResponseSchema.safeParse({ ...detailResponse, complainerEmail: "student@example.edu" }).success).toBe(false);
  });
});
