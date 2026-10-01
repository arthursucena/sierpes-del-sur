import {describe, expect, it} from "vitest";

import {
  validateWeeklyTableUpdate,
  type WeeklyTableUpdate,
} from "../../src/weeklyTables/updateWeeklyTable";

const validUpdate: WeeklyTableUpdate = {
  title: "La llamada de Cthulhu",
  system: "Call of Cthulhu",
  gameMasterName: "Keeper de prueba",
  weekday: 3,
  startsAt: "20:00",
  timeZone: "America/Argentina/Cordoba",
  locationName: "Sierpes del Sur",
  capacity: 6,
  beginnerFriendly: true,
  status: "open",
};

describe("validateWeeklyTableUpdate", () => {
  it("accepts a valid update", () => {
    expect(
      validateWeeklyTableUpdate(validUpdate, {
        confirmedCount: 3,
      }),
    ).toEqual(validUpdate);
  });

  it("allows capacity to equal confirmed reservations", () => {
    expect(
      validateWeeklyTableUpdate(
        {
          ...validUpdate,
          capacity: 3,
        },
        {
          confirmedCount: 3,
        },
      ).capacity,
    ).toBe(3);
  });

  it("rejects capacity below confirmed reservations", () => {
    expect(() =>
      validateWeeklyTableUpdate(
        {
          ...validUpdate,
          capacity: 2,
        },
        {
          confirmedCount: 3,
        },
      ),
    ).toThrow("CAPACITY_BELOW_CONFIRMED_COUNT");
  });

  it("rejects invalid weekdays", () => {
    expect(() =>
      validateWeeklyTableUpdate(
        {
          ...validUpdate,
          weekday: 0,
        },
        {
          confirmedCount: 0,
        },
      ),
    ).toThrow("INVALID_WEEKLY_TABLE_WEEKDAY");
  });

  it("rejects invalid local times", () => {
    expect(() =>
      validateWeeklyTableUpdate(
        {
          ...validUpdate,
          startsAt: "25:00",
        },
        {
          confirmedCount: 0,
        },
      ),
    ).toThrow("INVALID_WEEKLY_TABLE_START_TIME");
  });

  it("rejects invalid beginner-friendly values", () => {
    expect(() =>
      validateWeeklyTableUpdate(
        {
          ...validUpdate,
          beginnerFriendly: "yes" as unknown as boolean,
        },
        {
          confirmedCount: 0,
        },
      ),
    ).toThrow("INVALID_WEEKLY_TABLE_BEGINNER_FRIENDLY");
  });

  it("normalizes textual fields", () => {
    const result = validateWeeklyTableUpdate(
      {
        ...validUpdate,
        title: "  La última puerta  ",
        system: "  Dungeons & Dragons  ",
        gameMasterName: "  Directora  ",
        timeZone: "  America/Argentina/Cordoba  ",
        locationName: "  Sierpes del Sur  ",
      },
      {
        confirmedCount: 0,
      },
    );

    expect(result.title).toBe("La última puerta");
    expect(result.system).toBe("Dungeons & Dragons");
    expect(result.gameMasterName).toBe("Directora");
    expect(result.locationName).toBe("Sierpes del Sur");
  });
});
