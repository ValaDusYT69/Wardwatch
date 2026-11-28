import { describe, expect, it } from "vitest";
import { STATUS_TRANSITIONS } from "../../src/lib/constants/workflow";

describe("workflow transition rules", () => {
  it("allows the standard verification and assignment path", () => {
    expect(STATUS_TRANSITIONS.SUBMITTED).toContain("UNDER_REVIEW");
    expect(STATUS_TRANSITIONS.UNDER_REVIEW).toContain("VERIFIED");
    expect(STATUS_TRANSITIONS.VERIFIED).toContain("ASSIGNED");
  });

  it("prevents terminal rejected reports from being transitioned", () => {
    expect(STATUS_TRANSITIONS.REJECTED).toEqual([]);
  });

  it("requires admin review before a resolution can be resolved", () => {
    expect(STATUS_TRANSITIONS.IN_PROGRESS).not.toContain("RESOLVED");
    expect(STATUS_TRANSITIONS.RESOLUTION_SUBMITTED).toContain("RESOLVED");
    expect(STATUS_TRANSITIONS.RESOLUTION_SUBMITTED).toContain("REVISION_REQUESTED");
  });
});
