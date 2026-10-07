import {describe, expect, it} from "vitest";

import {
  buildWeeklyTableSession,
  buildWeeklyTableSessionId,
  getIsoWeekdayForLocalDate,
  parseWeeklyTableSession,
  requireLocalDate,
} from "../../src/weeklyTableSessions/weeklyTableSession";

const weeklyTable = {
  id: "demo-dnd",
  title: "La última puerta",
  system: "Dungeons & Dragons",
  gameMasterName: "DM de prueba",
  weekday: 5,
  startsAt: "21:00",
  timeZone: "America/Argentina/Cordoba",
  locationName: "Sierpes del Sur",
};

describe("weeklyTableSession", () => {
  it("valida una fecha civil real", () => {
    expect(requireLocalDate("2026-10-09")).toBe("2026-10-09");
  });

  it("rechaza fechas inexistentes", () => {
    expect(() => requireLocalDate("2026-02-30")).toThrow(
      "INVALID_WEEKLY_TABLE_SESSION_DATE",
    );
  });

  it("rechaza formatos de fecha no canónicos", () => {
    expect(() => requireLocalDate("09/10/2026")).toThrow(
      "INVALID_WEEKLY_TABLE_SESSION_DATE",
    );
  });

  it("calcula el día ISO de la fecha civil", () => {
    expect(getIsoWeekdayForLocalDate("2026-10-09")).toBe(5);
    expect(getIsoWeekdayForLocalDate("2026-10-11")).toBe(7);
  });

  it("genera una identidad determinística por mesa y fecha", () => {
    expect(buildWeeklyTableSessionId("demo-dnd", "2026-10-09")).toBe(
      "demo-dnd__2026-10-09",
    );
  });

  it("rechaza ids ambiguos para la identidad compuesta", () => {
    expect(() =>
      buildWeeklyTableSessionId("demo__dnd", "2026-10-09"),
    ).toThrow("INVALID_WEEKLY_TABLE_ID");
  });

  it("crea una sesión con snapshot histórico de la mesa", () => {
    expect(buildWeeklyTableSession(weeklyTable, "2026-10-09")).toEqual({
      id: "demo-dnd__2026-10-09",
      weeklyTableId: "demo-dnd",
      localDate: "2026-10-09",
      title: "La última puerta",
      system: "Dungeons & Dragons",
      gameMasterName: "DM de prueba",
      startsAt: "21:00",
      timeZone: "America/Argentina/Cordoba",
      locationName: "Sierpes del Sur",
      status: "scheduled",
    });
  });

  it("rechaza una fecha que no corresponde al día recurrente", () => {
    expect(() =>
      buildWeeklyTableSession(weeklyTable, "2026-10-08"),
    ).toThrow("WEEKLY_TABLE_SESSION_DATE_MISMATCH");
  });

  it("normaliza los textos del snapshot", () => {
    expect(
      buildWeeklyTableSession(
        {
          ...weeklyTable,
          title: "  La última puerta  ",
          system: "  Dungeons & Dragons ",
          gameMasterName: " DM de prueba ",
          timeZone: " America/Argentina/Cordoba ",
          locationName: " Sierpes del Sur ",
        },
        "2026-10-09",
      ),
    ).toMatchObject({
      title: "La última puerta",
      system: "Dungeons & Dragons",
      gameMasterName: "DM de prueba",
      timeZone: "America/Argentina/Cordoba",
      locationName: "Sierpes del Sur",
    });
  });
});

describe("parseWeeklyTableSession", () => {
  const storedSession = {
    weeklyTableId: "demo-dnd",
    localDate: "2026-10-09",
    title: "La última puerta",
    system: "Dungeons & Dragons",
    gameMasterName: "DM de prueba",
    startsAt: "21:00",
    timeZone: "America/Argentina/Cordoba",
    locationName: "Sierpes del Sur",
    status: "scheduled",
  };

  it("acepta una sesión persistida coherente con su identidad", () => {
    expect(
      parseWeeklyTableSession(
        "demo-dnd__2026-10-09",
        storedSession,
      ),
    ).toMatchObject({
      id: "demo-dnd__2026-10-09",
      weeklyTableId: "demo-dnd",
      localDate: "2026-10-09",
      startsAt: "21:00",
      status: "scheduled",
    });
  });

  it("rechaza una fecha persistida inválida", () => {
    expect(() =>
      parseWeeklyTableSession(
        "demo-dnd__2026-02-30",
        {
          ...storedSession,
          localDate: "2026-02-30",
        },
      ),
    ).toThrow("INVALID_WEEKLY_TABLE_SESSION");
  });

  it("rechaza un horario persistido inválido", () => {
    expect(() =>
      parseWeeklyTableSession(
        "demo-dnd__2026-10-09",
        {
          ...storedSession,
          startsAt: "25:00",
        },
      ),
    ).toThrow("INVALID_WEEKLY_TABLE_SESSION");
  });

  it("rechaza contenido que no corresponde al id canónico", () => {
    expect(() =>
      parseWeeklyTableSession(
        "demo-dnd__2026-10-09",
        {
          ...storedSession,
          weeklyTableId: "otra-mesa",
        },
      ),
    ).toThrow("INVALID_WEEKLY_TABLE_SESSION");
  });
});
