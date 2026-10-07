import {HttpsError} from "firebase-functions/v2/https";
import {describe, expect, it, vi} from "vitest";

import {
  handleRecordWeeklyTableAttendance,
} from "../../src/weeklyTableAttendances/recordWeeklyTableAttendanceCallable";

function request(
  data: Record<string, unknown>,
  uid = "admin-1",
) {
  return {
    auth: {uid},
    data,
  } as never;
}

describe("handleRecordWeeklyTableAttendance", () => {
  it("forces manual source at the trusted boundary", async () => {
    const service = vi.fn().mockResolvedValue({
      attendance: {
        id: "demo-dnd__2026-10-09__member-1",
        sessionId: "demo-dnd__2026-10-09",
        weeklyTableId: "demo-dnd",
        memberId: "member-1",
        source: "manual",
        subjectSnapshot: {
          localDate: "2026-10-09",
          title: "La última puerta",
          system: "Dungeons & Dragons",
          gameMasterName: "DM histórico",
          startsAt: "21:00",
          timeZone: "America/Argentina/Cordoba",
        },
      },
      created: true,
    });

    await handleRecordWeeklyTableAttendance(
      request({
        sessionId: " demo-dnd__2026-10-09 ",
        memberId: " member-1 ",
        source: "rfid",
      }),
      service,
    );

    expect(service).toHaveBeenCalledOnce();
    expect(service).toHaveBeenCalledWith({
      adminUid: "admin-1",
      sessionId: "demo-dnd__2026-10-09",
      memberId: "member-1",
      source: "manual",
    });
  });

  it("rejects unauthenticated requests", async () => {
    const service = vi.fn();

    await expect(
      handleRecordWeeklyTableAttendance(
        {
          auth: undefined,
          data: {
            sessionId: "demo-dnd__2026-10-09",
            memberId: "member-1",
          },
        } as never,
        service,
      ),
    ).rejects.toMatchObject({
      code: "unauthenticated",
    });

    expect(service).not.toHaveBeenCalled();
  });

  it("rejects missing arguments before calling the service", async () => {
    const service = vi.fn();

    await expect(
      handleRecordWeeklyTableAttendance(
        request({
          sessionId: " ",
          memberId: "member-1",
        }),
        service,
      ),
    ).rejects.toMatchObject({
      code: "invalid-argument",
    });

    expect(service).not.toHaveBeenCalled();
  });

  it("maps authorization failures to permission denied", async () => {
    const service = vi.fn().mockRejectedValue(
      new Error("ADMIN_REQUIRED"),
    );

    await expect(
      handleRecordWeeklyTableAttendance(
        request({
          sessionId: "demo-dnd__2026-10-09",
          memberId: "member-1",
        }),
        service,
      ),
    ).rejects.toMatchObject({
      code: "permission-denied",
    });
  });

  it("maps cancelled sessions to failed precondition", async () => {
    const service = vi.fn().mockRejectedValue(
      new Error("WEEKLY_TABLE_SESSION_CANCELLED"),
    );

    await expect(
      handleRecordWeeklyTableAttendance(
        request({
          sessionId: "demo-dnd__2026-10-09",
          memberId: "member-1",
        }),
        service,
      ),
    ).rejects.toMatchObject({
      code: "failed-precondition",
    });
  });

  it("maps unexpected failures to internal", async () => {
    const service = vi.fn().mockRejectedValue(
      new Error("INVALID_WEEKLY_TABLE_ATTENDANCE_REVISION"),
    );

    try {
      await handleRecordWeeklyTableAttendance(
        request({
          sessionId: "demo-dnd__2026-10-09",
          memberId: "member-1",
        }),
        service,
      );
      throw new Error("Expected callable to fail");
    } catch (error) {
      expect(error).toBeInstanceOf(HttpsError);
      expect((error as HttpsError).code).toBe("internal");
    }
  });
});
