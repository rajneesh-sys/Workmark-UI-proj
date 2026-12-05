import { describe, expect, it } from "vitest";
import {
  canCancelLeave,
  canReviewLeave,
  getCompanyDate,
  getLeaveStatusPresentation,
} from "./leave-utils";

describe("leave status and action rules", () => {
  it("only enables review for pending requests and cancellation for supported states", () => {
    expect(canReviewLeave("PENDING")).toBe(true);
    expect(canReviewLeave("APPROVED")).toBe(false);
    expect(canCancelLeave("PENDING", "2027-01-01", null)).toBe(true);
    expect(canCancelLeave("APPROVED", "2027-01-02", "2027-01-01")).toBe(true);
    expect(canCancelLeave("APPROVED", "2027-01-01", "2027-01-01")).toBe(false);
    expect(canCancelLeave("REJECTED", "2027-01-02", "2027-01-01")).toBe(false);
    expect(canCancelLeave("FUTURE_STATUS", "2027-01-02", "2027-01-01")).toBe(
      false,
    );
  });

  it("presents unrecognized statuses without granting them an action", () => {
    expect(getLeaveStatusPresentation("FUTURE_STATUS")).toEqual({
      label: "Unknown status",
      tone: "neutral",
    });
  });

  it("derives the cancellation date in the company's timezone", () => {
    expect(
      getCompanyDate(
        "America/Los_Angeles",
        new Date("2027-01-01T01:00:00.000Z"),
      ),
    ).toBe("2026-12-31");
    expect(getCompanyDate("not-a-timezone", new Date())).toBeNull();
  });
});
