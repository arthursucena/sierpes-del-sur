import {describe, expect, it, vi} from "vitest";

import {
  handleRemoveWeeklyTableAttendance,
} from "../../src/weeklyTableAttendances/removeWeeklyTableAttendanceCallable";

function request(
  data: Record<string, unknown>,
  uid = "admin-1",
) {
  return {
    auth: {uid},
    data,
  } as never;
}

describe("handleRemoveWeeklyTableAttendance", () => {
  it("passes only trusted identity and normalized identifiers", async () => {
    const service = vi.fn().mockResolvedValue({
      sessionId: "demo-dnd__2026-10-09",
      weeklyTableId: "demo-dnd",
      memberId: "member-1",
      deleted: true,
    });

    await handleRemoveWeeklyTableAttendance(
      request({
        sessionId: " demo-dnd__2026-10-09 ",
        memberId: " member-1 ",
        source: "rfid",
        adminUid: "attacker",
      }),
      service,
    );

    expect(service).toHaveBeenCalledOnce();
    expect(service).toHaveBeenCalledWith({
      adminUid: "admin-1",
      sessionId: "demo-dnd__2026-10-09",
      memberId: "member-1",
    });
  });

  it("rejects unauthenticated requests", async () => {
    const service = vi.fn();

    await expect(
      handleRemoveWeeklyTableAttendance(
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
      handleRemoveWeeklyTableAttendance(
        request({
          sessionId: "demo-dnd__2026-10-09",
          memberId: " ",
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
      handleRemoveWeeklyTableAttendance(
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

  it("maps missing attendance to not found", async () => {
    const service = vi.fn().mockRejectedValue(
      new Error("WEEKLY_TABLE_ATTENDANCE_NOT_FOUND"),
    );

    await expect(
      handleRemoveWeeklyTableAttendance(
        request({
          sessionId: "demo-dnd__2026-10-09",
          memberId: "member-1",
        }),
        service,
      ),
    ).rejects.toMatchObject({
      code: "not-found",
    });
  });

  it("maps malformed persisted state to internal", async () => {
    const service = vi.fn().mockRejectedValue(
      new Error("INVALID_WEEKLY_TABLE_ATTENDANCE"),
    );

    await expect(
      handleRemoveWeeklyTableAttendance(
        request({
          sessionId: "demo-dnd__2026-10-09",
          memberId: "member-1",
        }),
        service,
      ),
    ).rejects.toMatchObject({
      code: "internal",
    });
  });
});
