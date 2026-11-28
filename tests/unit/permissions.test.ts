import { describe, expect, it } from "vitest";
import { canAccessPath, hasRequiredRole } from "../../src/lib/permissions";

describe("role permission rules", () => {
  it("allows each role only within its own protected path prefix", () => {
    expect(canAccessPath("CITIZEN", "/citizen/reports/new")).toBe(true);
    expect(canAccessPath("ADMIN", "/admin/reports")).toBe(true);
    expect(canAccessPath("AUTHORITY", "/authority/tasks/task-1")).toBe(true);
  });

  it("does not grant cross-role dashboard access", () => {
    expect(canAccessPath("CITIZEN", "/admin/dashboard")).toBe(false);
    expect(canAccessPath("AUTHORITY", "/citizen/profile")).toBe(false);
  });

  it("checks explicit permitted roles without trusting a client value", () => {
    expect(hasRequiredRole("ADMIN", ["ADMIN"])).toBe(true);
    expect(hasRequiredRole("AUTHORITY", ["ADMIN"])).toBe(false);
  });
});
