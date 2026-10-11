import {describe, expect, it, vi} from "vitest";

import {
  handleGetMyMemberLegajo,
} from "../../src/memberLegajo/getMyMemberLegajoCallable";

const result = {
  memberId: "member-1",
  displayName: "Socio de Prueba",
  email: "member@sierpes.local",
  status: "active" as const,
  joinedAt: "2026-01-15",
  eventParticipations: [],
  weeklyTableReservations: [],
  weeklyTableAttendances: [],
};

describe("handleGetMyMemberLegajo", () => {
  it("derives identity exclusively from authenticated uid", async () => {
    const service = vi.fn(async () => result);

    const response = await handleGetMyMemberLegajo(
      {
        auth: {
          uid: "member-user",
        },
      } as never,
      service,
    );

    expect(service).toHaveBeenCalledWith({
      uid: "member-user",
    });
    expect(response).toEqual(result);
  });

  it("rejects unauthenticated requests", async () => {
    const service = vi.fn();

    await expect(
      handleGetMyMemberLegajo({} as never, service),
    ).rejects.toMatchObject({
      code: "unauthenticated",
    });

    expect(service).not.toHaveBeenCalled();
  });

  it("maps invalid member identity to permission denied", async () => {
    const service = vi.fn(async () => {
      throw new Error("MEMBER_IDENTITY_REQUIRED");
    });

    await expect(
      handleGetMyMemberLegajo(
        {
          auth: {
            uid: "member-user",
          },
        } as never,
        service,
      ),
    ).rejects.toMatchObject({
      code: "permission-denied",
    });
  });

  it("maps a missing canonical member to failed precondition", async () => {
    const service = vi.fn(async () => {
      throw new Error("MEMBER_NOT_FOUND");
    });

    await expect(
      handleGetMyMemberLegajo(
        {
          auth: {
            uid: "member-user",
          },
        } as never,
        service,
      ),
    ).rejects.toMatchObject({
      code: "failed-precondition",
    });
  });

  it("maps inconsistent activity data to internal", async () => {
    const service = vi.fn(async () => {
      throw new Error("INVALID_MEMBER_ACTIVITY_DATA");
    });

    await expect(
      handleGetMyMemberLegajo(
        {
          auth: {
            uid: "member-user",
          },
        } as never,
        service,
      ),
    ).rejects.toMatchObject({
      code: "internal",
    });
  });
});
