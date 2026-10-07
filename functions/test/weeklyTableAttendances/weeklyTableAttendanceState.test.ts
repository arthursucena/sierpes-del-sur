import {describe, expect, it} from "vitest";

import {
  parseWeeklyTableAttendanceState,
} from "../../src/weeklyTableAttendances/weeklyTableAttendanceState";

describe("parseWeeklyTableAttendanceState", () => {
  it("parses and normalizes valid persisted attendance state", () => {
    expect(
      parseWeeklyTableAttendanceState({
        sessionId: " table-1__2026-10-09 ",
        weeklyTableId: " table-1 ",
        memberId: " member-1 ",
        source: "manual",
        recordedAt: "ignored-by-domain-parser",
        recordedBy: "admin-1",
      }),
    ).toEqual({
      sessionId: "table-1__2026-10-09",
      weeklyTableId: "table-1",
      memberId: "member-1",
      source: "manual",
    });
  });

  it("accepts member IDs containing the session separator", () => {
    expect(
      parseWeeklyTableAttendanceState({
        sessionId: "table-1__2026-10-09",
        weeklyTableId: "table-1",
        memberId: "member__legacy",
        source: "manual",
      }).memberId,
    ).toBe("member__legacy");
  });

  it("accepts RFID as a persisted attendance source", () => {
    expect(
      parseWeeklyTableAttendanceState({
        sessionId: "table-1__2026-10-09",
        weeklyTableId: "table-1",
        memberId: "member-1",
        source: "rfid",
      }).source,
    ).toBe("rfid");
  });

  it.each([
    null,
    [],
    {},
    {
      sessionId: "",
      weeklyTableId: "table-1",
      memberId: "member-1",
      source: "manual",
    },
    {
      sessionId: "table-1__2026-10-09",
      weeklyTableId: "table__1",
      memberId: "member-1",
      source: "manual",
    },
    {
      sessionId: "table-1__2026-10-09",
      weeklyTableId: "table-1",
      memberId: "member-1",
      source: "invalid",
    },
  ])("rejects invalid persisted attendance state", (data) => {
    expect(() =>
      parseWeeklyTableAttendanceState(data),
    ).toThrow("INVALID_WEEKLY_TABLE_ATTENDANCE");
  });
});
