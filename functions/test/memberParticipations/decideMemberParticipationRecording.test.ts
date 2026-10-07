import {describe, expect, it} from "vitest";

import {
  decideMemberParticipationRecording,
} from "../../src/memberParticipations/decideMemberParticipationRecording";

describe("decideMemberParticipationRecording domain", () => {
  it("creates a participation when none exists", () => {
    expect(
      decideMemberParticipationRecording(
        null,
        ["player"],
      ),
    ).toEqual({
      action: "create",
    });
  });

  it("updates a participation when roles change", () => {
    expect(
      decideMemberParticipationRecording(
        ["player"],
        ["game-master"],
      ),
    ).toEqual({
      action: "update",
    });
  });

  it("reuses a participation when roles are identical", () => {
    expect(
      decideMemberParticipationRecording(
        ["player", "staff"],
        ["player", "staff"],
      ),
    ).toEqual({
      action: "reuse",
    });
  });

  it("reuses a participation when the same roles change order", () => {
    expect(
      decideMemberParticipationRecording(
        ["player", "staff"],
        ["staff", "player"],
      ),
    ).toEqual({
      action: "reuse",
    });
  });

  it("updates when the requested role set has a different size", () => {
    expect(
      decideMemberParticipationRecording(
        ["player", "staff"],
        ["player"],
      ),
    ).toEqual({
      action: "update",
    });
  });
});
