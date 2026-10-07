import {describe, expect, it} from "vitest";

import {
  decideWeeklyTableAttendanceRecording,
} from "../../src/weeklyTableAttendances/decideWeeklyTableAttendanceRecording";

describe("decideWeeklyTableAttendanceRecording", () => {
  it("crea cuando no existe una presencia actual", () => {
    expect(
      decideWeeklyTableAttendanceRecording(null),
    ).toEqual({
      action: "create",
    });
  });

  it("reutiliza una presencia actual sin crear otro hecho", () => {
    const attendance = {
      sessionId: "demo-dnd__2026-10-09",
      weeklyTableId: "demo-dnd",
      memberId: "member-1",
      source: "manual" as const,
    };

    expect(
      decideWeeklyTableAttendanceRecording(attendance),
    ).toEqual({
      action: "reuse",
      attendance,
    });
  });
});
