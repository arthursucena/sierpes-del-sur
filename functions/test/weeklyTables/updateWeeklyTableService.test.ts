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
  updateWeeklyTableService,
} from "../../src/weeklyTables/updateWeeklyTableService";
import type {
  WeeklyTableUpdate,
} from "../../src/weeklyTables/updateWeeklyTable";

const projectId = "sierpes-del-sur-update-weekly-table-test";
const app = initializeApp(
  {projectId},
  "update-weekly-table-tests",
);
let firestore: Firestore;

const validUpdate: WeeklyTableUpdate = {
  title: "La llamada de Cthulhu",
  system: "Call of Cthulhu",
  gameMasterName: "Keeper de prueba",
  weekday: 3,
  startsAt: "20:00",
  timeZone: "America/Argentina/Cordoba",
  locationName: "Sierpes del Sur",
  capacity: 6,
  beginnerFriendly: true,
  status: "open",
};

/**
 * Removes all emulator documents between integration tests.
 *
 * @return {Promise<void>} Completion promise.
 */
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

/**
 * Creates an application account fixture.
 *
 * @param {string} uid Firebase uid.
 * @param {"admin" | "member"} role Application role.
 * @return {Promise<void>} Completion promise.
 */
async function createAccount(
  uid: string,
  role: "admin" | "member",
): Promise<void> {
  await firestore.collection("accounts").doc(uid).set({
    email: `${uid}@example.com`,
    memberId: `${uid}-member`,
    role,
  });
}

/**
 * Creates a weekly-table fixture.
 *
 * @param {number} confirmedCount Trusted confirmed-seat count.
 * @return {Promise<void>} Completion promise.
 */
async function createWeeklyTable(
  confirmedCount: number,
): Promise<void> {
  await firestore.collection("weeklyTables").doc("table-1").set({
    ...validUpdate,
    confirmedCount,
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

describe("updateWeeklyTableService integration", () => {
  it("updates a weekly table as an admin", async () => {
    await createAccount("admin-uid", "admin");
    await createWeeklyTable(2);

    const result = await updateWeeklyTableService(firestore, {
      weeklyTableId: " table-1 ",
      adminUid: "admin-uid",
      update: {
        ...validUpdate,
        title: "  Nueva campaña  ",
        capacity: 5,
      },
    });

    expect(result).toEqual({
      weeklyTableId: "table-1",
      changed: true,
    });

    const table = await firestore
      .collection("weeklyTables")
      .doc("table-1")
      .get();

    expect(table.get("title")).toBe("Nueva campaña");
    expect(table.get("capacity")).toBe(5);
    expect(table.get("confirmedCount")).toBe(2);
    expect(table.get("updatedAt")).toBeDefined();
  });

  it("rejects updates from a non-admin account", async () => {
    await createAccount("member-uid", "member");
    await createWeeklyTable(2);

    await expect(
      updateWeeklyTableService(firestore, {
        weeklyTableId: "table-1",
        adminUid: "member-uid",
        update: validUpdate,
      }),
    ).rejects.toThrow("ADMIN_REQUIRED");

    const table = await firestore
      .collection("weeklyTables")
      .doc("table-1")
      .get();

    expect(table.get("title")).toBe(validUpdate.title);
  });

  it("rejects capacity below confirmed reservations", async () => {
    await createAccount("admin-uid", "admin");
    await createWeeklyTable(4);

    await expect(
      updateWeeklyTableService(firestore, {
        weeklyTableId: "table-1",
        adminUid: "admin-uid",
        update: {
          ...validUpdate,
          capacity: 3,
        },
      }),
    ).rejects.toThrow("CAPACITY_BELOW_CONFIRMED_COUNT");

    const table = await firestore
      .collection("weeklyTables")
      .doc("table-1")
      .get();

    expect(table.get("capacity")).toBe(validUpdate.capacity);
    expect(table.get("confirmedCount")).toBe(4);
  });

  it("allows capacity to equal confirmed reservations", async () => {
    await createAccount("admin-uid", "admin");
    await createWeeklyTable(4);

    await expect(
      updateWeeklyTableService(firestore, {
        weeklyTableId: "table-1",
        adminUid: "admin-uid",
        update: {
          ...validUpdate,
          capacity: 4,
        },
      }),
    ).resolves.toEqual({
      weeklyTableId: "table-1",
      changed: true,
    });

    const table = await firestore
      .collection("weeklyTables")
      .doc("table-1")
      .get();

    expect(table.get("capacity")).toBe(4);
    expect(table.get("confirmedCount")).toBe(4);
  });

  it("treats a missing confirmedCount as zero", async () => {
    await createAccount("admin-uid", "admin");

    await firestore.collection("weeklyTables").doc("table-1").set({
      ...validUpdate,
    });

    await expect(
      updateWeeklyTableService(firestore, {
        weeklyTableId: "table-1",
        adminUid: "admin-uid",
        update: {
          ...validUpdate,
          capacity: 1,
        },
      }),
    ).resolves.toEqual({
      weeklyTableId: "table-1",
      changed: true,
    });

    const table = await firestore
      .collection("weeklyTables")
      .doc("table-1")
      .get();

    expect(table.get("capacity")).toBe(1);
    expect(table.get("confirmedCount")).toBeUndefined();
  });

  it("rejects updates for a missing weekly table", async () => {
    await createAccount("admin-uid", "admin");

    await expect(
      updateWeeklyTableService(firestore, {
        weeklyTableId: "missing-table",
        adminUid: "admin-uid",
        update: validUpdate,
      }),
    ).rejects.toThrow("WEEKLY_TABLE_NOT_FOUND");
  });
});
