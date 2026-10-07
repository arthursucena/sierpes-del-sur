import {deleteApp, initializeApp} from "firebase-admin/app";
import {Firestore, getFirestore} from "firebase-admin/firestore";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from "vitest";

import {
  deleteMemberParticipationService,
} from "../../src/memberParticipations/deleteMemberParticipationService";

const projectId =
  "sierpes-del-sur-member-participation-delete-test";

const app = initializeApp(
  {projectId},
  "member-participation-delete-tests",
);

let firestore: Firestore;

async function clearFirestore(): Promise<void> {
  const host = process.env.FIRESTORE_EMULATOR_HOST;

  if (!host) {
    throw new Error("FIRESTORE_EMULATOR_HOST is required");
  }

  const response = await fetch(
    `http://${host}/emulator/v1/projects/` +
      `${projectId}/databases/(default)/documents`,
    {method: "DELETE"},
  );

  if (!response.ok) {
    throw new Error(
      `Failed to clear Firestore emulator: ${response.status}`,
    );
  }
}

async function seedBase(
  role = "admin",
): Promise<void> {
  await firestore.collection("accounts").doc("admin-uid").set({
    email: "admin@example.com",
    role,
  });

  await firestore.collection("events").doc("event-1").set({
    title: " Evento de prueba ",
    startsAt: "2026-10-31T10:00",
    timeZone: " America/Argentina/Cordoba ",
    locationName: " Sierpes del Sur ",
  });

  await firestore.collection("members").doc("member-1").set({
    displayName: "Socio de prueba",
  });
}

beforeAll(() => {
  if (!process.env.FIRESTORE_EMULATOR_HOST) {
    throw new Error(
      "Integration tests must run against the Firestore emulator",
    );
  }

  firestore = getFirestore(app);
});

beforeEach(async () => {
  await clearFirestore();
});

afterAll(async () => {
  await deleteApp(app);
});

describe("deleteMemberParticipationService integration", () => {
  it("deletes the stable participation document", async () => {
    await seedBase();

    const reference = firestore
      .collection("memberParticipations")
      .doc("event-1__member-1");

    await reference.set({
      eventId: "event-1",
      memberId: "member-1",
      roles: ["player"],
    });

    const result = await deleteMemberParticipationService(
      firestore,
      {
        adminUid: "admin-uid",
        eventId: " event-1 ",
        memberId: " member-1 ",
      },
    );

    expect(result).toEqual({
      participationId: "event-1__member-1",
      eventId: "event-1",
      memberId: "member-1",
      deleted: true,
    });

    expect((await reference.get()).exists).toBe(false);

    const activitySnapshot = await firestore
      .collection("memberActivityEvents")
      .get();

    expect(activitySnapshot.size).toBe(1);

    const activity = activitySnapshot.docs[0];

    expect(activity.get("kind")).toBe("event-participation");
    expect(activity.get("action")).toBe("removed");
    expect(activity.get("memberId")).toBe("member-1");
    expect(activity.get("eventId")).toBe("event-1");
    expect(activity.get("participationId")).toBe("event-1__member-1");
    expect(activity.get("aggregateRevision")).toBe(1);
    expect(activity.get("roles")).toEqual(["player"]);
    expect(activity.get("actorUid")).toBe("admin-uid");
    expect(activity.get("subjectSnapshot")).toEqual({
      title: "Evento de prueba",
      startsAt: "2026-10-31T10:00",
      timeZone: "America/Argentina/Cordoba",
      locationName: "Sierpes del Sur",
    });
    expect(activity.get("occurredAt")).toBeDefined();

    const revision = await firestore
      .collection("memberParticipationRevisions")
      .doc("event-1__member-1")
      .get();

    expect(revision.exists).toBe(true);
    expect(revision.get("revision")).toBe(1);
  });

  it("continues an existing durable revision when removing participation",
    async () => {
      await seedBase();

      const participationRef = firestore
        .collection("memberParticipations")
        .doc("event-1__member-1");

      await participationRef.set({
        eventId: "event-1",
        memberId: "member-1",
        roles: ["player"],
      });

      await firestore
        .collection("memberParticipationRevisions")
        .doc("event-1__member-1")
        .set({
          revision: 7,
        });

      await deleteMemberParticipationService(firestore, {
        adminUid: "admin-uid",
        eventId: "event-1",
        memberId: "member-1",
      });

      const [participation, revision, activitySnapshot] =
        await Promise.all([
          participationRef.get(),
          firestore
            .collection("memberParticipationRevisions")
            .doc("event-1__member-1")
            .get(),
          firestore
            .collection("memberActivityEvents")
            .get(),
        ]);

      expect(participation.exists).toBe(false);
      expect(revision.get("revision")).toBe(8);
      expect(activitySnapshot.size).toBe(1);
      expect(
        activitySnapshot.docs[0].get("aggregateRevision"),
      ).toBe(8);
    });

  it("rejects an invalid durable revision without deleting participation",
    async () => {
      await seedBase();

      const participationRef = firestore
        .collection("memberParticipations")
        .doc("event-1__member-1");

      await participationRef.set({
        eventId: "event-1",
        memberId: "member-1",
        roles: ["player"],
      });

      await firestore
        .collection("memberParticipationRevisions")
        .doc("event-1__member-1")
        .set({
          revision: 0,
        });

      await expect(
        deleteMemberParticipationService(firestore, {
          adminUid: "admin-uid",
          eventId: "event-1",
          memberId: "member-1",
        }),
      ).rejects.toThrow("INVALID_AGGREGATE_REVISION");

      const [participation, revision, activitySnapshot] =
        await Promise.all([
          participationRef.get(),
          firestore
            .collection("memberParticipationRevisions")
            .doc("event-1__member-1")
            .get(),
          firestore
            .collection("memberActivityEvents")
            .get(),
        ]);

      expect(participation.exists).toBe(true);
      expect(participation.get("roles")).toEqual(["player"]);
      expect(revision.get("revision")).toBe(0);
      expect(activitySnapshot.empty).toBe(true);
    });

  it("rejects a missing participation", async () => {
    await seedBase();

    await expect(
      deleteMemberParticipationService(firestore, {
        adminUid: "admin-uid",
        eventId: "event-1",
        memberId: "member-1",
      }),
    ).rejects.toThrow("PARTICIPATION_NOT_FOUND");
  });

  it("rejects a non-admin account", async () => {
    await seedBase("member");

    await firestore
      .collection("memberParticipations")
      .doc("event-1__member-1")
      .set({
        eventId: "event-1",
        memberId: "member-1",
        roles: ["player"],
      });

    await expect(
      deleteMemberParticipationService(firestore, {
        adminUid: "admin-uid",
        eventId: "event-1",
        memberId: "member-1",
      }),
    ).rejects.toThrow("ADMIN_REQUIRED");
  });

  it("rejects a missing event", async () => {
    await seedBase();

    await firestore.collection("events").doc("event-1").delete();

    await expect(
      deleteMemberParticipationService(firestore, {
        adminUid: "admin-uid",
        eventId: "event-1",
        memberId: "member-1",
      }),
    ).rejects.toThrow("EVENT_NOT_FOUND");
  });

  it("rejects a participation with mismatched data", async () => {
    await seedBase();

    await firestore
      .collection("memberParticipations")
      .doc("event-1__member-1")
      .set({
        eventId: "another-event",
        memberId: "member-1",
        roles: ["player"],
      });

    await expect(
      deleteMemberParticipationService(firestore, {
        adminUid: "admin-uid",
        eventId: "event-1",
        memberId: "member-1",
      }),
    ).rejects.toThrow("PARTICIPATION_MISMATCH");
  });
});
