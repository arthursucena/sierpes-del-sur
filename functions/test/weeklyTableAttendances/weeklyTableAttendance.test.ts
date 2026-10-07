import {describe, expect, it} from "vitest";

import {
  buildWeeklyTableAttendance,
  buildWeeklyTableAttendanceSessionSnapshot,
  isWeeklyTableAttendanceSource,
} from "../../src/weeklyTableAttendances/weeklyTableAttendance";

const sessionSnapshot = {
  localDate: "2026-10-09",
  title: "La última puerta",
  system: "Dungeons & Dragons",
  gameMasterName: "DM de prueba",
  startsAt: "21:00",
  timeZone: "America/Argentina/Cordoba",
  locationName: "Sierpes del Sur",
};

describe("weeklyTableAttendance", () => {

  it("reconoce solamente fuentes de presencia soportadas", () => {
    expect(isWeeklyTableAttendanceSource("manual")).toBe(true);
    expect(isWeeklyTableAttendanceSource("rfid")).toBe(true);
    expect(isWeeklyTableAttendanceSource("import")).toBe(false);
  });

  it("normaliza el snapshot histórico de la sesión", () => {
    expect(
      buildWeeklyTableAttendanceSessionSnapshot({
        ...sessionSnapshot,
        title: "  La última puerta  ",
        locationName: "  Sierpes del Sur  ",
      }),
    ).toEqual(sessionSnapshot);
  });

  it("omite una ubicación histórica vacía", () => {
    expect(
      buildWeeklyTableAttendanceSessionSnapshot({
        ...sessionSnapshot,
        locationName: "   ",
      }),
    ).toEqual({
      localDate: "2026-10-09",
      title: "La última puerta",
      system: "Dungeons & Dragons",
      gameMasterName: "DM de prueba",
      startsAt: "21:00",
      timeZone: "America/Argentina/Cordoba",
    });
  });

  it("rechaza una fecha civil inexistente", () => {
    expect(() =>
      buildWeeklyTableAttendanceSessionSnapshot({
        ...sessionSnapshot,
        localDate: "2026-02-30",
      }),
    ).toThrow("INVALID_WEEKLY_TABLE_ATTENDANCE_SNAPSHOT");
  });

  it("rechaza un horario inválido", () => {
    expect(() =>
      buildWeeklyTableAttendanceSessionSnapshot({
        ...sessionSnapshot,
        startsAt: "25:00",
      }),
    ).toThrow("INVALID_WEEKLY_TABLE_ATTENDANCE_SNAPSHOT");
  });

  it("construye una presencia manual completa", () => {
    expect(
      buildWeeklyTableAttendance({
        sessionId: "demo-dnd__2026-10-09",
        weeklyTableId: "demo-dnd",
        memberId: "member-1",
        source: "manual",
        subjectSnapshot: sessionSnapshot,
      }),
    ).toEqual({
      sessionId: "demo-dnd__2026-10-09",
      weeklyTableId: "demo-dnd",
      memberId: "member-1",
      source: "manual",
      subjectSnapshot: sessionSnapshot,
    });
  });
});
