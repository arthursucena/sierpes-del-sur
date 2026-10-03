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
  linkMemberAccountService,
} from "../../src/auth/linkMemberAccountService";

const projectId = "sierpes-del-sur-test";
const app = initializeApp({projectId}, "link-member-account-tests");
let firestore: Firestore;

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
    `http://${host}/emulator/v1/projects/${projectId}/databases/(default)/documents`,
    {method: "DELETE"},
  );

  if (!response.ok) {
    throw new Error(`Failed to clear Firestore emulator: ${response.status}`);
  }
}

/**
 * Creates a member fixture directly through the trusted Admin SDK.
 *
 * @param {string} memberId Member document id.
 * @param {string} email Normalized member email.
 * @return {Promise<void>} Completion promise.
 */
async function createMember(
  memberId: string,
  email: string,
): Promise<void> {
  await firestore.collection("members").doc(memberId).set({
    displayName: "Test Member",
    email,
    status: "active",
    joinedAt: "2026-09-28",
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

describe("linkMemberAccountService visitor accounts", () => {
  it("creates a visitor account when no member matches the verified email", async () => {
    const result = await linkMemberAccountService(firestore, {
      uid: "visitor-uid",
      email: "visitor@example.com",
      emailVerified: true,
    });

    expect(result).toEqual({
      status: "visitor-created",
    });

    const account = await firestore
      .collection("accounts")
      .doc("visitor-uid")
      .get();

    expect(account.data()).toEqual({
      email: "visitor@example.com",
      role: "visitor",
    });
  });

  it("preserves an existing admin when no member matches", async () => {
    await firestore.collection("accounts").doc("admin-uid").set({
      email: "admin@example.com",
      role: "admin",
    });

    const result = await linkMemberAccountService(firestore, {
      uid: "admin-uid",
      email: "admin@example.com",
      emailVerified: true,
    });

    expect(result).toEqual({
      status: "visitor-created",
    });

    const account = await firestore
      .collection("accounts")
      .doc("admin-uid")
      .get();

    expect(account.data()).toEqual({
      email: "admin@example.com",
      role: "admin",
    });
  });
});

describe("linkMemberAccountService integration", () => {
  it("creates the account and member claim atomically", async () => {
    await createMember("member-1", "member@example.com");

    const result = await linkMemberAccountService(firestore, {
      uid: "uid-1",
      email: "member@example.com",
      emailVerified: true,
    });

    expect(result).toEqual({
      status: "linked",
      memberId: "member-1",
    });

    const [account, claim] = await Promise.all([
      firestore.collection("accounts").doc("uid-1").get(),
      firestore.collection("memberAccountClaims").doc("member-1").get(),
    ]);

    expect(account.data()).toEqual({
      email: "member@example.com",
      memberId: "member-1",
      role: "member",
    });

    expect(claim.data()).toEqual({
      uid: "uid-1",
    });
  });

  it("prevents another uid from claiming the same member", async () => {
    await createMember("member-1", "member@example.com");

    await linkMemberAccountService(firestore, {
      uid: "uid-1",
      email: "member@example.com",
      emailVerified: true,
    });

    await expect(
      linkMemberAccountService(firestore, {
        uid: "uid-2",
        email: "member@example.com",
        emailVerified: true,
      }),
    ).rejects.toThrow("MEMBER_ALREADY_CLAIMED");

    const secondAccount = await firestore
      .collection("accounts")
      .doc("uid-2")
      .get();

    expect(secondAccount.exists).toBe(false);
  });

  it("does not leave a partial account when the claim conflicts", async () => {
    await createMember("member-1", "member@example.com");

    await firestore
      .collection("memberAccountClaims")
      .doc("member-1")
      .set({uid: "another-uid"});

    await expect(
      linkMemberAccountService(firestore, {
        uid: "uid-1",
        email: "member@example.com",
        emailVerified: true,
      }),
    ).rejects.toThrow("MEMBER_ALREADY_CLAIMED");

    const account = await firestore
      .collection("accounts")
      .doc("uid-1")
      .get();

    expect(account.exists).toBe(false);
  });

  it("is idempotent and preserves an existing admin role", async () => {
    await createMember("arthur", "admin@example.com");

    await firestore.collection("accounts").doc("admin-uid").set({
      email: "admin@example.com",
      memberId: "arthur",
      role: "admin",
    });

    await firestore
      .collection("memberAccountClaims")
      .doc("arthur")
      .set({uid: "admin-uid"});

    const result = await linkMemberAccountService(firestore, {
      uid: "admin-uid",
      email: "admin@example.com",
      emailVerified: true,
    });

    expect(result).toEqual({
      status: "linked",
      memberId: "arthur",
    });

    const account = await firestore
      .collection("accounts")
      .doc("admin-uid")
      .get();

    expect(account.get("role")).toBe("admin");
  });
});
