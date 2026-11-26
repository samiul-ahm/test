export const COMPLAINT_STATUS = {
  SUBMITTED: "Submitted",
  TRIAGED: "Triaged",
  ASSIGNED: "Assigned",
  IN_PROGRESS: "In progress",
  NEEDS_INFO: "Needs info from student",
  RESOLUTION_PROPOSED: "Resolution proposed",
  CLOSED: "Closed",
  MERGED: "Merged (duplicate)",
  REOPENED: "Reopened",
  APPEALED: "Appealed",
} as const;
export const COMPLAINT_STATUSES = [
  COMPLAINT_STATUS.SUBMITTED,
  COMPLAINT_STATUS.TRIAGED,
  COMPLAINT_STATUS.ASSIGNED,
  COMPLAINT_STATUS.IN_PROGRESS,
  COMPLAINT_STATUS.NEEDS_INFO,
  COMPLAINT_STATUS.RESOLUTION_PROPOSED,
  COMPLAINT_STATUS.CLOSED,
  COMPLAINT_STATUS.MERGED,
  COMPLAINT_STATUS.REOPENED,
  COMPLAINT_STATUS.APPEALED,
] as const;
export type ComplaintStatus = (typeof COMPLAINT_STATUSES)[number];

export const COMPLAINT_TASK_STATUSES = ["Assigned", "In progress", "Resolution proposed"] as const;
export type ComplaintTaskStatus = (typeof COMPLAINT_TASK_STATUSES)[number];

export const COMPLAINT_ROLE = {
  COMPLAINER: "Complainer",
  VIEWER: "Viewer",
  ASSIGNED_RESOLVER: "Assigned Resolver",
  OWNER: "Owner",
  CCM_MEMBER: "CCM member",
  ADMIN: "Admin",
} as const;
export const COMPLAINT_ROLES = [
  COMPLAINT_ROLE.COMPLAINER,
  COMPLAINT_ROLE.VIEWER,
  COMPLAINT_ROLE.ASSIGNED_RESOLVER,
  COMPLAINT_ROLE.OWNER,
  COMPLAINT_ROLE.CCM_MEMBER,
  COMPLAINT_ROLE.ADMIN,
] as const;
export type ComplaintRole = (typeof COMPLAINT_ROLES)[number];

export const MOCK_USER_ROLE = {
  STUDENT: "Student",
  ASSIGNED_RESOLVER: "Assigned Resolver",
  OWNER: "Owner",
  CCM: "CCM",
  ADMIN: "Admin",
} as const;
export const MOCK_USER_ROLES = [
  MOCK_USER_ROLE.STUDENT,
  MOCK_USER_ROLE.ASSIGNED_RESOLVER,
  MOCK_USER_ROLE.OWNER,
  MOCK_USER_ROLE.CCM,
  MOCK_USER_ROLE.ADMIN,
] as const;
export type MockUserRole = (typeof MOCK_USER_ROLES)[number];

export const SYSTEM_ROLE = {
  USER: "user",
  CCM: "ccm",
  ADMIN: "admin",
} as const;
export const SYSTEM_ROLES = [SYSTEM_ROLE.USER, SYSTEM_ROLE.CCM, SYSTEM_ROLE.ADMIN] as const;
export type SystemRole = (typeof SYSTEM_ROLES)[number];

export const COMPONENT_MEMBER_ROLE = {
  SENIOR_RESOLVER: "senior_resolver",
  RESOLVER: "resolver",
} as const;
export const COMPONENT_MEMBER_ROLES = [COMPONENT_MEMBER_ROLE.SENIOR_RESOLVER, COMPONENT_MEMBER_ROLE.RESOLVER] as const;
export type ComponentMemberRole = (typeof COMPONENT_MEMBER_ROLES)[number];

export const PRIORITIES = ["Critical", "High", "Medium", "Low"] as const;
export type Priority = (typeof PRIORITIES)[number];

export const COMPLAINT_CATEGORIES = ["Academic", "Administration", "Not sure"] as const;
export type ComplaintCategory = (typeof COMPLAINT_CATEGORIES)[number];
