import { describe, expect, it } from "vitest";
import { COMPLAINT_ROLES, COMPLAINT_STATUSES, PRIORITIES } from "./enums.js";
import { ALLOWED_TRANSITIONS, dueDateFromPriority, isTransitionAllowed, OWNERSHIP_CHANGE_ACTIONS, PRIORITY_DUE_HOURS } from "./rules.js";

describe("priority due dates", () => {
  const start = new Date("2026-01-01T00:00:00.000Z");

  it.each(PRIORITIES)("maps %s to its fixed due interval", (priority) => {
    expect(dueDateFromPriority(priority, start).getTime() - start.getTime()).toBe(PRIORITY_DUE_HOURS[priority] * 3_600_000);
  });
});

describe("allowed transitions", () => {
  it.each(ALLOWED_TRANSITIONS.flatMap((rule) => rule.from.flatMap((from) => rule.roles.map((role) => ({ rule, from, role })))))(
    "allows the documented $from → $rule.to row for $role",
    ({ rule, from, role }) => {
      expect(isTransitionAllowed(from, rule.to, role, rule.action)).toBe(true);
    },
  );

  it("rejects every status, role, and ownership-action combination missing from the table", () => {
    const actions = [undefined, ...OWNERSHIP_CHANGE_ACTIONS];

    for (const from of COMPLAINT_STATUSES) {
      for (const to of COMPLAINT_STATUSES) {
        for (const role of COMPLAINT_ROLES) {
          for (const action of actions) {
            const explicitlyAllowed = ALLOWED_TRANSITIONS.some((rule) =>
              rule.from.includes(from) && rule.to === to && rule.roles.includes(role) && rule.action === action,
            );
            expect(isTransitionAllowed(from, to, role, action)).toBe(explicitlyAllowed);
          }
        }
      }
    }
  });

  it("treats ownership changes as explicit timeline actions, not plain status transitions", () => {
    expect(isTransitionAllowed("Triaged", "Triaged", "Owner")).toBe(false);
    expect(isTransitionAllowed("Triaged", "Triaged", "Owner", "forward")).toBe(true);
    expect(isTransitionAllowed("Triaged", "Triaged", "Owner", "escalate")).toBe(true);
    expect(isTransitionAllowed("Triaged", "Triaged", "Admin", "admin_reassignment")).toBe(true);
  });

  it("allows CCM to request more information before triage", () => {
    expect(isTransitionAllowed("Submitted", "Needs info from student", "CCM member")).toBe(true);
  });
});
