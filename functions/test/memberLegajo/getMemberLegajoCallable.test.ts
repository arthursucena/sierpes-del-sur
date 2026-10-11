import {describe, expect, it, vi} from "vitest";

import {
  handleGetMemberLegajo,
} from "../../src/memberLegajo/getMemberLegajoCallable";
import type {
  MemberLegajo,
} from "../../src/memberLegajo/getMemberLegajoService";

const legajo: MemberLegajo = {
  memberId: "member-1",
  displayName: "Socio de Prueba",
  email: "member@sierpes.local",
  status: "active",
  joinedAt: "2026-01-15",
  eventParticipations: [],
  weeklyTableReservations: [],
  weeklyTableAttendances: [],
};

function request(
  uid: string | null,
  data: {memberId?: unknown},
) {
  return {
    auth: uid ? {uid} : undefined,
    data,
  } as never;
}

describe("handleGetMemberLegajo", () => {
  it("passes trusted identity and normalized memberId to the service", async () => {
    const service = vi.fn().mockResolvedValue(legajo);

    const result = await handleGetMemberLegajo(
      request("admin-1", {memberId: "  member-1  "}),
      service,
    );

    expect(service).toHaveBeenCalledWith({
      adminUid: "admin-1",
      memberId: "member-1",
    });
    expect(result).toEqual(legajo);
  });

  it("rejects unauthenticated requests", async () => {
    const service = vi.fn();

    await expect(
      handleGetMemberLegajo(
        request(null, {memberId: "member-1"}),
        service,
      ),
    ).rejects.toMatchObject({
      code: "unauthenticated",
    });

    expect(service).not.toHaveBeenCalled();
  });

  it("rejects invalid memberId before calling the service", async () => {
    const service = vi.fn();

    await expect(
      handleGetMemberLegajo(
        request("admin-1", {memberId: "   "}),
        service,
      ),
    ).rejects.toMatchObject({
      code: "invalid-argument",
    });

    expect(service).not.toHaveBeenCalled();
  });

  it("maps authorization failures to permission-denied", async () => {
    const service = vi.fn().mockRejectedValue(
      new Error("ADMIN_REQUIRED"),
    );

    await expect(
      handleGetMemberLegajo(
        request("member-user", {memberId: "member-1"}),
        service,
      ),
    ).rejects.toMatchObject({
      code: "permission-denied",
    });
  });

  it("maps a missing member to not-found", async () => {
    const service = vi.fn().mockRejectedValue(
      new Error("MEMBER_NOT_FOUND"),
    );

    await expect(
      handleGetMemberLegajo(
        request("admin-1", {memberId: "missing-member"}),
        service,
      ),
    ).rejects.toMatchObject({
      code: "not-found",
    });
  });

  it("maps inconsistent data to internal", async () => {
    const service = vi.fn().mockRejectedValue(
      new Error("EVENT_NOT_FOUND"),
    );

    await expect(
      handleGetMemberLegajo(
        request("admin-1", {memberId: "member-1"}),
        service,
      ),
    ).rejects.toMatchObject({
      code: "internal",
    });
  });
});
