import {Timestamp} from "firebase-admin/firestore";
import {describe, expect, it, vi} from "vitest";

import {defaultMemberProfileVisibility} from
  "../../src/memberProfiles/memberProfile";
import {getMemberProfileService} from
  "../../src/memberProfiles/getMemberProfileService";

interface FakeDocument {
  exists: boolean;
  data?: Record<string, unknown>;
}

interface FakeQueryDocument {
  id: string;
  data: Record<string, unknown>;
}

/**
 * Builds the Firestore subset required by profile-read tests.
 *
 * @param {Record<string, FakeDocument>} documents Fake documents by path.
 * @param {FakeQueryDocument[]} activityDocuments Fake activity documents.
 * @return {object} Firestore test double.
 */
function buildFirestore(
  documents: Record<string, FakeDocument>,
  activityDocuments: FakeQueryDocument[] = [],
) {
  const getDocument = (path: string) => {
    const document = documents[path];

    return {
      exists: document?.exists ?? false,
      get: (field: string) => document?.data?.[field],
      data: () => document?.data,
    };
  };

  const activityGet = vi.fn(async () => ({
    docs: activityDocuments.map((document) => ({
      id: document.id,
      data: () => document.data,
    })),
  }));

  const activityWhere = vi.fn(
    (
      field: string,
      operator: string,
      value: unknown,
    ) => {
      if (
        field !== "memberId" ||
        operator !== "==" ||
        typeof value !== "string"
      ) {
        throw new Error("UNEXPECTED_ACTIVITY_QUERY");
      }

      return {
        get: activityGet,
      };
    },
  );

  const db = {
    collection: vi.fn((collectionName: string) => {
      if (collectionName === "memberActivityEvents") {
        return {
          where: activityWhere,
        };
      }

      return {
        doc: vi.fn((documentId: string) => ({
          get: vi.fn(async () =>
            getDocument(`${collectionName}/${documentId}`)),
        })),
      };
    }),
  };

  return {
    db,
    activityWhere,
    activityGet,
  };
}

/**
 * Builds the canonical documents required for a profile read.
 *
 * @return {Record<string, FakeDocument>} Canonical fixtures.
 */
function canonicalDocuments(): Record<string, FakeDocument> {
  return {
    "accounts/caller-user": {
      exists: true,
      data: {
        role: "member",
        memberId: "caller-member",
      },
    },
    "members/caller-member": {
      exists: true,
      data: {
        displayName: "Caller",
        email: "caller@example.com",
        status: "active",
        joinedAt: "2026-01-01",
      },
    },
    "members/target-member": {
      exists: true,
      data: {
        displayName: "Target Member",
        email: "target@example.com",
        status: "active",
        joinedAt: "2026-02-01",
      },
    },
  };
}

describe("getMemberProfileService", () => {
  it("returns default visible profile without creating data", async () => {
    const {db} = buildFirestore(canonicalDocuments());

    const result = await getMemberProfileService(
      db as never,
      {
        uid: "caller-user",
        memberId: "target-member",
      },
    );

    expect(result).toEqual({
      memberId: "target-member",
      displayName: "Target Member",
      publicName: "",
      bio: "",
      favoriteSystems: [],
    });
  });

  it("applies target visibility to institutional fields", async () => {
    const {db} = buildFirestore({
      ...canonicalDocuments(),
      "memberProfiles/target-member": {
        exists: true,
        data: {
          publicName: "Target",
          bio: "Perfil visible.",
          favoriteSystems: ["Pathfinder"],
          visibility: {
            ...defaultMemberProfileVisibility,
            email: "members",
            joinedAt: "members",
          },
        },
      },
    });

    const result = await getMemberProfileService(
      db as never,
      {
        uid: "caller-user",
        memberId: "target-member",
      },
    );

    expect(result).toEqual({
      memberId: "target-member",
      displayName: "Target Member",
      publicName: "Target",
      bio: "Perfil visible.",
      favoriteSystems: ["Pathfinder"],
      email: "target@example.com",
      joinedAt: "2026-02-01",
    });

    expect(result).not.toHaveProperty("status");
  });

  it("returns only minimum identity when profile is private", async () => {
    const {db} = buildFirestore({
      ...canonicalDocuments(),
      "memberProfiles/target-member": {
        exists: true,
        data: {
          publicName: "Target",
          bio: "No visible.",
          favoriteSystems: ["Pathfinder"],
          visibility: {
            profile: "private",
            email: "members",
            memberStatus: "members",
            joinedAt: "members",
            activity: "private",
            eventParticipations: "private",
            weeklyTableAttendances: "private",
          },
        },
      },
    });

    const result = await getMemberProfileService(
      db as never,
      {
        uid: "caller-user",
        memberId: "target-member",
      },
    );

    expect(result).toEqual({
      memberId: "target-member",
      displayName: "Target Member",
    });
  });

  it("rejects caller accounts without member identity", async () => {
    const {db} = buildFirestore({
      "accounts/caller-user": {
        exists: true,
        data: {
          role: "visitor",
        },
      },
    });

    await expect(
      getMemberProfileService(
        db as never,
        {
          uid: "caller-user",
          memberId: "target-member",
        },
      ),
    ).rejects.toThrow("MEMBER_IDENTITY_NOT_FOUND");
  });

  it("rejects an orphaned caller member identity", async () => {
    const {db} = buildFirestore({
      "accounts/caller-user": {
        exists: true,
        data: {
          role: "member",
          memberId: "missing-caller",
        },
      },
      "members/target-member": {
        exists: true,
      },
    });

    await expect(
      getMemberProfileService(
        db as never,
        {
          uid: "caller-user",
          memberId: "target-member",
        },
      ),
    ).rejects.toThrow("CALLER_MEMBER_NOT_FOUND");
  });

  it("rejects a missing target member", async () => {
    const documents = canonicalDocuments();
    delete documents["members/target-member"];

    const {db} = buildFirestore(documents);

    await expect(
      getMemberProfileService(
        db as never,
        {
          uid: "caller-user",
          memberId: "target-member",
        },
      ),
    ).rejects.toThrow("MEMBER_NOT_FOUND");
  });

  it("fails closed when the stored social profile is malformed", async () => {
    const {db} = buildFirestore({
      ...canonicalDocuments(),
      "memberProfiles/target-member": {
        exists: true,
        data: {
          publicName: "Target",
          bio: "",
          favoriteSystems: [],
          visibility: {
            ...defaultMemberProfileVisibility,
            email: "public",
          },
        },
      },
    });

    await expect(
      getMemberProfileService(
        db as never,
        {
          uid: "caller-user",
          memberId: "target-member",
        },
      ),
    ).rejects.toThrow("INVALID_MEMBER_PROFILE_DATA");
  });
  it("does not read activity when social history is private", async () => {
    const {db, activityWhere} = buildFirestore(
      canonicalDocuments(),
    );

    await getMemberProfileService(
      db as never,
      {
        uid: "caller-user",
        memberId: "target-member",
      },
    );

    expect(activityWhere).not.toHaveBeenCalled();
  });

  it("projects authorized event participations from causal facts", async () => {
    const {db, activityWhere} = buildFirestore(
      {
        ...canonicalDocuments(),
        "memberProfiles/target-member": {
          exists: true,
          data: {
            publicName: "Target",
            bio: "Perfil visible.",
            favoriteSystems: ["Pathfinder"],
            visibility: {
              ...defaultMemberProfileVisibility,
              eventParticipations: "members",
            },
          },
        },
      },
      [
        {
          id: "activity-1",
          data: {
            memberId: "target-member",
            kind: "event-participation",
            action: "recorded",
            occurredAt: Timestamp.fromDate(
              new Date("2026-10-01T20:00:00.000Z"),
            ),
            actorUid: "admin-user",
            eventId: "event-1",
            participationId: "participation-1",
            aggregateRevision: 1,
            roles: ["player"],
            subjectSnapshot: {
              title: "Rosario Juega Rol",
              startsAt: "18:00",
              timeZone: "America/Argentina/Cordoba",
              locationName: "Rosario",
            },
          },
        },
      ],
    );

    const result = await getMemberProfileService(
      db as never,
      {
        uid: "caller-user",
        memberId: "target-member",
      },
    );

    expect(result.eventParticipations).toEqual([
      {
        eventId: "event-1",
        roles: ["player"],
        event: {
          title: "Rosario Juega Rol",
          startsAt: "18:00",
          timeZone: "America/Argentina/Cordoba",
          locationName: "Rosario",
        },
      },
    ]);

    expect(result).not.toHaveProperty("weeklyTableAttendances");

    expect(activityWhere).toHaveBeenCalledWith(
      "memberId",
      "==",
      "target-member",
    );
  });

  it("projects authorized weekly table attendances", async () => {
    const {db, activityWhere} = buildFirestore(
      {
        ...canonicalDocuments(),
        "memberProfiles/target-member": {
          exists: true,
          data: {
            publicName: "Target",
            bio: "Perfil visible.",
            favoriteSystems: ["Pathfinder"],
            visibility: {
              ...defaultMemberProfileVisibility,
              weeklyTableAttendances: "members",
            },
          },
        },
      },
      [
        {
          id: "attendance-recorded",
          data: {
            memberId: "target-member",
            kind: "weekly-table-attendance",
            action: "recorded",
            occurredAt: Timestamp.fromDate(
              new Date("2026-10-09T23:00:00.000Z"),
            ),
            actorUid: "admin-user",
            weeklyTableId: "demo-dnd",
            sessionId: "demo-dnd__2026-10-09",
            aggregateRevision: 1,
            source: "manual",
            subjectSnapshot: {
              localDate: "2026-10-09",
              title: "Mesa semanal",
              system: "D&D 5e",
              gameMasterName: "Game Master",
              startsAt: "21:00",
              timeZone: "America/Argentina/Cordoba",
              locationName: "Sierpes del Sur",
            },
          },
        },
      ],
    );

    const result = await getMemberProfileService(
      db as never,
      {
        uid: "caller-user",
        memberId: "target-member",
      },
    );

    expect(result.weeklyTableAttendances).toEqual([
      {
        weeklyTableId: "demo-dnd",
        sessionId: "demo-dnd__2026-10-09",
        session: {
          localDate: "2026-10-09",
          title: "Mesa semanal",
          system: "D&D 5e",
          gameMasterName: "Game Master",
          startsAt: "21:00",
          timeZone: "America/Argentina/Cordoba",
          locationName: "Sierpes del Sur",
        },
      },
    ]);

    expect(result).not.toHaveProperty("eventParticipations");

    expect(
      result.weeklyTableAttendances?.[0],
    ).not.toHaveProperty("source");

    expect(activityWhere).toHaveBeenCalledWith(
      "memberId",
      "==",
      "target-member",
    );
  });

  it("fails closed when required causal activity is inconsistent", async () => {
    const {db} = buildFirestore(
      {
        ...canonicalDocuments(),
        "memberProfiles/target-member": {
          exists: true,
          data: {
            publicName: "Target",
            bio: "",
            favoriteSystems: [],
            visibility: {
              ...defaultMemberProfileVisibility,
              eventParticipations: "members",
            },
          },
        },
      },
      [
        {
          id: "event-revision-two",
          data: {
            memberId: "target-member",
            kind: "event-participation",
            action: "recorded",
            occurredAt: Timestamp.fromDate(
              new Date("2026-10-01T20:00:00.000Z"),
            ),
            actorUid: "admin-user",
            eventId: "event-1",
            participationId: "participation-1",
            aggregateRevision: 2,
            roles: ["player"],
            subjectSnapshot: {
              title: "Rosario Juega Rol",
              startsAt: "18:00",
              timeZone: "America/Argentina/Cordoba",
              locationName: "Rosario",
            },
          },
        },
      ],
    );

    await expect(
      getMemberProfileService(
        db as never,
        {
          uid: "caller-user",
          memberId: "target-member",
        },
      ),
    ).rejects.toThrow("INVALID_MEMBER_ACTIVITY_DATA");
  });
});
