import {describe, expect, it} from "vitest";

import {
  buildMemberReservationId,
  decideReservationRequest,
} from "../../src/weeklyTables/requestTableReservation";

describe("requestTableReservation domain", () => {
  it("builds a deterministic reservation ID", () => {
    expect(
      buildMemberReservationId("table-1", "member-1"),
    ).toBe("table-1__member-1");
  });

  it("creates a pending reservation when none exists", () => {
    expect(decideReservationRequest(null)).toEqual({
      action: "create",
      status: "pending",
    });
  });

  it("reuses an existing pending reservation", () => {
    expect(decideReservationRequest({status: "pending"})).toEqual({
      action: "reuse",
      status: "pending",
    });
  });

  it("reuses an existing confirmed reservation", () => {
    expect(decideReservationRequest({status: "confirmed"})).toEqual({
      action: "reuse",
      status: "confirmed",
    });
  });

  it("reuses an existing waitlisted reservation", () => {
    expect(decideReservationRequest({status: "waitlisted"})).toEqual({
      action: "reuse",
      status: "waitlisted",
    });
  });

  it("reopens a cancelled reservation as pending", () => {
    expect(decideReservationRequest({status: "cancelled"})).toEqual({
      action: "reopen",
      status: "pending",
    });
  });
});
