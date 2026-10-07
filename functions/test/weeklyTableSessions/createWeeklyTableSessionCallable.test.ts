import {HttpsError} from "firebase-functions/v2/https";
import {describe, expect, it, vi} from "vitest";

import {
  handleCreateWeeklyTableSession,
} from "../../src/weeklyTableSessions/createWeeklyTableSessionCallable";

function request(
  data: Record<string, unknown>,
  uid?: string,
) {
  return {
    data,
    auth: uid ? {uid} : undefined,
  } as never;
}

describe("handleCreateWeeklyTableSession", () => {
  it("rechaza solicitudes sin autenticación", async () => {
    const service = vi.fn();

    await expect(
      handleCreateWeeklyTableSession(
        request({
          weeklyTableId: "demo-dnd",
          localDate: "2026-10-09",
        }),
        service,
      ),
    ).rejects.toMatchObject({
      code: "unauthenticated",
    });

    expect(service).not.toHaveBeenCalled();
  });

  it("rechaza una mesa ausente", async () => {
    const service = vi.fn();

    await expect(
      handleCreateWeeklyTableSession(
        request(
          {localDate: "2026-10-09"},
          "admin-1",
        ),
        service,
      ),
    ).rejects.toMatchObject({
      code: "invalid-argument",
    });

    expect(service).not.toHaveBeenCalled();
  });

  it("rechaza una fecha ausente", async () => {
    const service = vi.fn();

    await expect(
      handleCreateWeeklyTableSession(
        request(
          {weeklyTableId: "demo-dnd"},
          "admin-1",
        ),
        service,
      ),
    ).rejects.toMatchObject({
      code: "invalid-argument",
    });

    expect(service).not.toHaveBeenCalled();
  });

  it("deriva el admin desde Auth y normaliza la intención", async () => {
    const result = {
      session: {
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
      created: true,
    };

    const service = vi.fn().mockResolvedValue(result);

    await expect(
      handleCreateWeeklyTableSession(
        request(
          {
            weeklyTableId: "  demo-dnd  ",
            localDate: "  2026-10-09  ",
          },
          "admin-1",
        ),
        service,
      ),
    ).resolves.toEqual(result);

    expect(service).toHaveBeenCalledOnce();
    expect(service).toHaveBeenCalledWith({
      adminUid: "admin-1",
      weeklyTableId: "demo-dnd",
      localDate: "2026-10-09",
    });
  });

  it("mapea falta de permisos", async () => {
    const service = vi.fn().mockRejectedValue(
      new Error("ADMIN_REQUIRED"),
    );

    await expect(
      handleCreateWeeklyTableSession(
        request(
          {
            weeklyTableId: "demo-dnd",
            localDate: "2026-10-09",
          },
          "member-1",
        ),
        service,
      ),
    ).rejects.toMatchObject({
      code: "permission-denied",
    });
  });

  it("mapea mesa inexistente", async () => {
    const service = vi.fn().mockRejectedValue(
      new Error("WEEKLY_TABLE_NOT_FOUND"),
    );

    await expect(
      handleCreateWeeklyTableSession(
        request(
          {
            weeklyTableId: "missing",
            localDate: "2026-10-09",
          },
          "admin-1",
        ),
        service,
      ),
    ).rejects.toMatchObject({
      code: "not-found",
    });
  });

  it("mapea una fecha que no corresponde a la recurrencia", async () => {
    const service = vi.fn().mockRejectedValue(
      new Error("WEEKLY_TABLE_SESSION_DATE_MISMATCH"),
    );

    await expect(
      handleCreateWeeklyTableSession(
        request(
          {
            weeklyTableId: "demo-dnd",
            localDate: "2026-10-08",
          },
          "admin-1",
        ),
        service,
      ),
    ).rejects.toMatchObject({
      code: "failed-precondition",
    });
  });

  it("mapea una sesión persistida inválida", async () => {
    const service = vi.fn().mockRejectedValue(
      new Error("INVALID_WEEKLY_TABLE_SESSION"),
    );

    try {
      await handleCreateWeeklyTableSession(
        request(
          {
            weeklyTableId: "demo-dnd",
            localDate: "2026-10-09",
          },
          "admin-1",
        ),
        service,
      );

      throw new Error("EXPECTED_CALLABLE_ERROR");
    } catch (error) {
      expect(error).toBeInstanceOf(HttpsError);
      expect(error).toMatchObject({
        code: "failed-precondition",
      });
    }
  });
});
