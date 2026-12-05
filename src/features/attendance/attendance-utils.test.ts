import { describe, expect, it } from "vitest";
import type { AttendanceView } from "../../types/api";
import {
  companyLocalDateTimeToInstant,
  getAttendanceAction,
  getAttendanceStatusPresentation,
  getCompanyDate,
  getMonthDateRange,
  getPreviousCompanyDate,
  isValidTimeZone,
} from "./attendance-utils";

const record: AttendanceView = {
  id: "attendance-1",
  companyId: "company-1",
  employeeId: "employee-1",
  attendanceDate: "2026-03-10",
  checkInTime: "2026-03-10T08:00:00Z",
  checkOutTime: null,
  totalWorkingMinutes: null,
  status: "PRESENT",
};

describe("attendance date and status utilities", () => {
  it("uses the company timezone to determine the local date", () => {
    expect(
      getCompanyDate("America/Los_Angeles", new Date("2026-03-10T01:00:00Z")),
    ).toBe("2026-03-09");
  });

  it("creates calendar month boundaries and a prior company date", () => {
    expect(getMonthDateRange("2024-02")).toEqual({
      from: "2024-02-01",
      to: "2024-02-29",
      year: 2024,
      monthNumber: 2,
    });
    expect(getPreviousCompanyDate("2024-03-01")).toBe("2024-02-29");
  });

  it("recognizes invalid company timezone values without crashing the page", () => {
    expect(isValidTimeZone("America/Los_Angeles")).toBe(true);
    expect(isValidTimeZone("Not/A_Timezone")).toBe(false);
  });

  it("does not allow actions for an unknown status or an existing day record", () => {
    expect(
      getAttendanceAction(
        [{ ...record, status: "UNRECOGNIZED" }],
        "2026-03-10",
      ),
    ).toBe("unavailable");
    expect(getAttendanceAction([record], "2026-03-10")).toBe("check-out");
    expect(
      getAttendanceAction(
        [{ ...record, checkOutTime: "2026-03-10T17:00:00Z" }],
        "2026-03-10",
      ),
    ).toBe("unavailable");
    expect(getAttendanceStatusPresentation("UNRECOGNIZED").tone).toBe(
      "neutral",
    );
  });

  it("rejects daylight-saving gaps and repeated local times instead of guessing", () => {
    expect(() =>
      companyLocalDateTimeToInstant("2024-03-10T02:30", "America/New_York"),
    ).toThrow(/does not exist/);
    expect(() =>
      companyLocalDateTimeToInstant("2024-11-03T01:30", "America/New_York"),
    ).toThrow(/occurs twice/);
  });
});
