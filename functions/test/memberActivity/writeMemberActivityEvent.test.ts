import {describe, expect, it, vi} from "vitest";

import {
  writeMemberActivityEvent,
} from "../../src/memberActivity/writeMemberActivityEvent";

describe("writeMemberActivityEvent", () => {
  it("appends one immutable activity event to the provided transaction", () => {
    const create = vi.fn();
    const transaction = {
      create,
    };

    const activityEventRef = {
      id: "activity-1",
    };

    const doc = vi.fn(() => activityEventRef);
    const collection = vi.fn(() => ({doc}));

    const db = {
      collection,
    };

    const event = {
      kind: "weekly-table-reservation" as const,
      action: "confirmed" as const,
      memberId: "member-1",
      weeklyTableId: "table-1",
      reservationId: "reservation-1",
      aggregateRevision: 1,
      actorUid: "admin-1",
      subjectSnapshot: {
                title: "Mesa de prueba",
                system: "Dungeons & Dragons",
                gameMasterName: "DM de prueba",
                weekday: 5,
                startsAt: "21:00",
                timeZone: "America/Argentina/Cordoba",
              }
    };

    const result = writeMemberActivityEvent(
      db as never,
      transaction as never,
      event,
    );

    expect(collection).toHaveBeenCalledOnce();
    expect(collection).toHaveBeenCalledWith("memberActivityEvents");
    expect(doc).toHaveBeenCalledOnce();
    expect(create).toHaveBeenCalledOnce();

    expect(create).toHaveBeenCalledWith(
      activityEventRef,
      expect.objectContaining(event),
    );

    expect(
      create.mock.calls[0]?.[1],
    ).toHaveProperty("occurredAt");

    expect(result).toEqual({
      activityEventId: "activity-1",
    });
  });

  it("does not perform a standalone Firestore write", () => {
    const create = vi.fn();
    const set = vi.fn();

    const activityEventRef = {
      id: "activity-2",
      set,
    };

    const db = {
      collection: vi.fn(() => ({
        doc: vi.fn(() => activityEventRef),
      })),
    };

    writeMemberActivityEvent(
      db as never,
      {create} as never,
      {
        kind: "event-participation",
        action: "recorded",
        memberId: "member-1",
        eventId: "event-1",
        participationId: "event-1__member-1",
        roles: ["player"],
        aggregateRevision: 1,
        actorUid: "admin-1",
        subjectSnapshot: {
                  title: "Evento de prueba",
                  startsAt: "2026-10-31T10:00",
                  timeZone: "America/Argentina/Cordoba",
                }
      },
    );

    expect(create).toHaveBeenCalledOnce();
    expect(set).not.toHaveBeenCalled();
  });

  it("creates a distinct document reference for each historical fact", () => {
    const create = vi.fn();

    const references = [
      {id: "activity-1"},
      {id: "activity-2"},
    ];

    const doc = vi
      .fn()
      .mockReturnValueOnce(references[0])
      .mockReturnValueOnce(references[1]);

    const db = {
      collection: vi.fn(() => ({doc})),
    };

    const transaction = {
      create,
    };

    const first = writeMemberActivityEvent(
      db as never,
      transaction as never,
      {
        kind: "weekly-table-reservation",
        action: "confirmed",
        memberId: "member-1",
        weeklyTableId: "table-1",
        reservationId: "reservation-1",
        aggregateRevision: 1,
        actorUid: "admin-1",
        subjectSnapshot: {
                  title: "Mesa de prueba",
                  system: "Dungeons & Dragons",
                  gameMasterName: "DM de prueba",
                  weekday: 5,
                  startsAt: "21:00",
                  timeZone: "America/Argentina/Cordoba",
                }
      },
    );

    const second = writeMemberActivityEvent(
      db as never,
      transaction as never,
      {
        kind: "weekly-table-reservation",
        action: "confirmed",
        memberId: "member-1",
        weeklyTableId: "table-1",
        reservationId: "reservation-1",
        aggregateRevision: 1,
        actorUid: "admin-1",
        subjectSnapshot: {
                  title: "Mesa de prueba",
                  system: "Dungeons & Dragons",
                  gameMasterName: "DM de prueba",
                  weekday: 5,
                  startsAt: "21:00",
                  timeZone: "America/Argentina/Cordoba",
                }
      },
    );

    expect(first.activityEventId).toBe("activity-1");
    expect(second.activityEventId).toBe("activity-2");
    expect(create).toHaveBeenCalledTimes(2);
  });
});
