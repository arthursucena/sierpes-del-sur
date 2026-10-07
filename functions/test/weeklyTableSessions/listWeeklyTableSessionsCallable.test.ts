import {describe, expect, it, vi} from "vitest";

import {
  handleListWeeklyTableSessions,
} from "../../src/weeklyTableSessions/listWeeklyTableSessionsCallable";

function request(uid?: string) {
  return {
    data: {},
    auth: uid ? {uid} : undefined,
  } as never;
}

describe("handleListWeeklyTableSessions", () => {
  it("rejects unauthenticated callers", async () => {
    const service = vi.fn();

    await expect(
      handleListWeeklyTableSessions(
        request(),
        service,
      ),
    ).rejects.toMatchObject({
      code: "unauthenticated",
    });

    expect(service).not.toHaveBeenCalled();
  });

  it("derives admin uid from Auth", async () => {
    const sessions = [
      {
        id: "demo-dnd__2026-10-09",
        weeklyTableId: "demo-dnd",
        localDate: "2026-10-09",
        title: "La última puerta",
        system: "Dungeons & Dragons",
        gameMasterName: "DM de prueba",
        startsAt: "21:00",
        timeZone: "America/Argentina/Cordoba",
        status: "scheduled" as const,
      },
    ];

    const service = vi.fn().mockResolvedValue(sessions);

    await expect(
      handleListWeeklyTableSessions(
        request("admin-1"),
        service,
      ),
    ).resolves.toEqual(sessions);

    expect(service).toHaveBeenCalledOnce();
    expect(service).toHaveBeenCalledWith({
      adminUid: "admin-1",
    });
  });

  it("preserves an empty session list", async () => {
    const service = vi.fn().mockResolvedValue([]);

    await expect(
      handleListWeeklyTableSessions(
        request("admin-1"),
        service,
      ),
    ).resolves.toEqual([]);
  });

  it.each([
    "ACCOUNT_NOT_FOUND",
    "ADMIN_REQUIRED",
  ])("maps %s to permission-denied", async (code) => {
    const service = vi.fn().mockRejectedValue(new Error(code));

    await expect(
      handleListWeeklyTableSessions(
        request("admin-1"),
        service,
      ),
    ).rejects.toMatchObject({
      code: "permission-denied",
    });
  });

  it("maps corrupted persisted sessions to internal", async () => {
    const service = vi.fn().mockRejectedValue(
      new Error("INVALID_WEEKLY_TABLE_SESSION"),
    );

    await expect(
      handleListWeeklyTableSessions(
        request("admin-1"),
        service,
      ),
    ).rejects.toMatchObject({
      code: "internal",
    });
  });

  it("maps unexpected failures to internal", async () => {
    const service = vi.fn().mockRejectedValue(
      new Error("UNEXPECTED_FAILURE"),
    );

    await expect(
      handleListWeeklyTableSessions(
        request("admin-1"),
        service,
      ),
    ).rejects.toMatchObject({
      code: "internal",
    });
  });
});
