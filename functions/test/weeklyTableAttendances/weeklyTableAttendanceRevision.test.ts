import {describe, expect, it} from "vitest";

import {
  nextWeeklyTableAttendanceRevision,
} from "../../src/weeklyTableAttendances/weeklyTableAttendanceRevision";

describe("nextWeeklyTableAttendanceRevision", () => {
  it("empieza en uno cuando el documento no existe", () => {
    expect(
      nextWeeklyTableAttendanceRevision(false, undefined),
    ).toBe(1);
  });

  it("incrementa una revisión válida existente", () => {
    expect(
      nextWeeklyTableAttendanceRevision(true, 4),
    ).toBe(5);
  });

  it("rechaza un documento existente sin revisión", () => {
    expect(() =>
      nextWeeklyTableAttendanceRevision(true, undefined),
    ).toThrow("INVALID_WEEKLY_TABLE_ATTENDANCE_REVISION");
  });

  it("rechaza una revisión existente inválida", () => {
    expect(() =>
      nextWeeklyTableAttendanceRevision(true, 0),
    ).toThrow("INVALID_WEEKLY_TABLE_ATTENDANCE_REVISION");

    expect(() =>
      nextWeeklyTableAttendanceRevision(true, 1.5),
    ).toThrow("INVALID_WEEKLY_TABLE_ATTENDANCE_REVISION");

    expect(() =>
      nextWeeklyTableAttendanceRevision(true, "1"),
    ).toThrow("INVALID_WEEKLY_TABLE_ATTENDANCE_REVISION");
  });
});
