import {CallableRequest, HttpsError} from "firebase-functions/v2/https";
import {describe, expect, it, vi} from "vitest";

import {
  handleUpdateWeeklyTable,
} from "../../src/weeklyTables/updateWeeklyTableCallable";
import type {
  UpdateWeeklyTableResult,
} from "../../src/weeklyTables/updateWeeklyTableService";

const validUpdate = {
  title: "La llamada de Cthulhu",
  system: "Call of Cthulhu",
  gameMasterName: "Keeper de prueba",
  weekday: 3,
  startsAt: "20:00",
  timeZone: "America/Argentina/Cordoba",
  locationName: "Sierpes del Sur",
  capacity: 6,
  beginnerFriendly: true,
  status: "open" as const,
};

type TestRequest = CallableRequest<{
  weeklyTableId?: unknown;
  update?: unknown;
  adminUid?: unknown;
}>;

/**
 * Creates a minimal callable request for boundary tests.
 *
 * @param {unknown} weeklyTableId Weekly-table id from the client.
 * @param {unknown} update Editable weekly-table data.
 * @param {string} uid Optional authenticated Firebase uid.
 * @param {unknown} adminUid Untrusted client-supplied admin uid.
 * @return {TestRequest} Callable request fixture.
 */
function createRequest(
  weeklyTableId: unknown,
  update: unknown,
  uid?: string,
  adminUid?: unknown,
): TestRequest {
  return {
    data: {
      weeklyTableId,
      update,
      adminUid,
    },
    auth: uid ?
      {
        uid,
        token: {},
      } :
      undefined,
  } as TestRequest;
}

describe("handleUpdateWeeklyTable", () => {
  it("rejects unauthenticated callers", async () => {
    const service = vi.fn();

    await expect(
      handleUpdateWeeklyTable(
        createRequest("table-1", validUpdate),
        service,
      ),
    ).rejects.toMatchObject({
      code: "unauthenticated",
    });

    expect(service).not.toHaveBeenCalled();
  });

  it("rejects an invalid weekly-table id", async () => {
    const service = vi.fn();

    await expect(
      handleUpdateWeeklyTable(
        createRequest("   ", validUpdate, "admin-uid"),
        service,
      ),
    ).rejects.toMatchObject({
      code: "invalid-argument",
    });

    expect(service).not.toHaveBeenCalled();
  });

  it("rejects a missing update object", async () => {
    const service = vi.fn();

    await expect(
      handleUpdateWeeklyTable(
        createRequest("table-1", null, "admin-uid"),
        service,
      ),
    ).rejects.toMatchObject({
      code: "invalid-argument",
    });

    expect(service).not.toHaveBeenCalled();
  });

  it.each([
    {
      field: "capacity",
      value: "6",
    },
    {
      field: "beginnerFriendly",
      value: "true",
    },
    {
      field: "status",
      value: "archived",
    },
    {
      field: "locationName",
      value: 123,
    },
  ])(
    "rejects invalid runtime type for $field",
    async ({field, value}) => {
      const service = vi.fn();

      const invalidUpdate = {
        ...validUpdate,
        [field]: value,
      };

      await expect(
        handleUpdateWeeklyTable(
          createRequest(
            "table-1",
            invalidUpdate,
            "admin-uid",
          ),
          service,
        ),
      ).rejects.toMatchObject({
        code: "invalid-argument",
      });

      expect(service).not.toHaveBeenCalled();
    },
  );

  it("derives admin uid exclusively from authentication", async () => {
    const result: UpdateWeeklyTableResult = {
      weeklyTableId: "table-1",
      changed: true,
    };

    const service = vi.fn().mockResolvedValue(result);

    await expect(
      handleUpdateWeeklyTable(
        createRequest(
          " table-1 ",
          validUpdate,
          "real-admin",
          "forged-admin",
        ),
        service,
      ),
    ).resolves.toEqual(result);

    expect(service).toHaveBeenCalledTimes(1);

    const serviceInput = service.mock.calls[0][0];

    expect(serviceInput).toEqual({
      weeklyTableId: "table-1",
      adminUid: "real-admin",
      update: validUpdate,
    });

    expect(serviceInput).not.toHaveProperty(
      "adminUid",
      "forged-admin",
    );
  });

  it("does not forward confirmedCount from the browser", async () => {
    const result: UpdateWeeklyTableResult = {
      weeklyTableId: "table-1",
      changed: true,
    };

    const service = vi.fn().mockResolvedValue(result);

    const maliciousUpdate = {
      ...validUpdate,
      confirmedCount: 0,
    };

    await handleUpdateWeeklyTable(
      createRequest(
        "table-1",
        maliciousUpdate,
        "admin-uid",
      ),
      service,
    );

    const serviceInput = service.mock.calls[0][0];

    expect(serviceInput.update).toEqual(validUpdate);
    expect(serviceInput.update).not.toHaveProperty(
      "confirmedCount",
    );
  });

  it("maps authorization failures to permission denied", async () => {
    const service = vi.fn().mockRejectedValue(
      new Error("ADMIN_REQUIRED"),
    );

    await expect(
      handleUpdateWeeklyTable(
        createRequest("table-1", validUpdate, "member-uid"),
        service,
      ),
    ).rejects.toMatchObject({
      code: "permission-denied",
    });
  });

  it("maps missing tables to not found", async () => {
    const service = vi.fn().mockRejectedValue(
      new Error("WEEKLY_TABLE_NOT_FOUND"),
    );

    await expect(
      handleUpdateWeeklyTable(
        createRequest("table-1", validUpdate, "admin-uid"),
        service,
      ),
    ).rejects.toMatchObject({
      code: "not-found",
    });
  });

  it("maps capacity conflicts to failed precondition", async () => {
    const service = vi.fn().mockRejectedValue(
      new Error("CAPACITY_BELOW_CONFIRMED_COUNT"),
    );

    try {
      await handleUpdateWeeklyTable(
        createRequest("table-1", validUpdate, "admin-uid"),
        service,
      );

      throw new Error("Expected callable to reject");
    } catch (error) {
      expect(error).toBeInstanceOf(HttpsError);
      expect(error).toMatchObject({
        code: "failed-precondition",
      });
    }
  });

  it("maps invalid domain data to invalid argument", async () => {
    const service = vi.fn().mockRejectedValue(
      new Error("INVALID_WEEKLY_TABLE_START_TIME"),
    );

    await expect(
      handleUpdateWeeklyTable(
        createRequest("table-1", validUpdate, "admin-uid"),
        service,
      ),
    ).rejects.toMatchObject({
      code: "invalid-argument",
    });
  });
});
