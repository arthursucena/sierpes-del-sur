import {describe, expect, it} from "vitest";

import {
  decideMemberAccountLink,
  normalizeEmail,
} from "../../src/auth/linkMemberAccount";

describe("linkMemberAccount security contract", () => {
  it("normalizes email before matching", () => {
    expect(normalizeEmail("  Arthur@Example.COM ")).toBe(
      "arthur@example.com",
    );
  });

  it("rejects unauthenticated callers", () => {
    expect(() =>
      decideMemberAccountLink({
        auth: {
          email: "arthur@example.com",
          emailVerified: true,
        },
        members: [],
      }),
    ).toThrow("UNAUTHENTICATED");
  });

  it("rejects callers without a verified email", () => {
    expect(() =>
      decideMemberAccountLink({
        auth: {
          uid: "uid-1",
          email: "arthur@example.com",
          emailVerified: false,
        },
        members: [],
      }),
    ).toThrow("EMAIL_NOT_VERIFIED");
  });

  it("returns no-member when no member matches the email", () => {
    expect(
      decideMemberAccountLink({
        auth: {
          uid: "uid-1",
          email: "arthur@example.com",
          emailVerified: true,
        },
        members: [],
      }),
    ).toEqual({status: "no-member"});
  });

  it("returns duplicate-member when multiple members match", () => {
    expect(
      decideMemberAccountLink({
        auth: {
          uid: "uid-1",
          email: "arthur@example.com",
          emailVerified: true,
        },
        members: [
          {id: "member-1", email: "arthur@example.com"},
          {id: "member-2", email: "ARTHUR@example.com"},
        ],
      }),
    ).toEqual({status: "duplicate-member"});
  });

  it("links exactly one matching member", () => {
    expect(
      decideMemberAccountLink({
        auth: {
          uid: "uid-1",
          email: "arthur@example.com",
          emailVerified: true,
        },
        members: [
          {id: "member-1", email: "arthur@example.com"},
        ],
      }),
    ).toEqual({
      status: "linked",
      memberId: "member-1",
    });
  });

  it("rejects a member already claimed by another uid", () => {
    expect(() =>
      decideMemberAccountLink({
        auth: {
          uid: "uid-1",
          email: "arthur@example.com",
          emailVerified: true,
        },
        members: [
          {id: "member-1", email: "arthur@example.com"},
        ],
        existingClaim: {
          uid: "uid-2",
        },
      }),
    ).toThrow("MEMBER_ALREADY_CLAIMED");
  });

  it("is idempotent for the same account and member", () => {
    expect(
      decideMemberAccountLink({
        auth: {
          uid: "uid-1",
          email: "arthur@example.com",
          emailVerified: true,
        },
        members: [
          {id: "member-1", email: "arthur@example.com"},
        ],
        existingAccount: {
          memberId: "member-1",
          role: "member",
        },
        existingClaim: {
          uid: "uid-1",
        },
      }),
    ).toEqual({
      status: "linked",
      memberId: "member-1",
    });
  });

  it("rejects an account already linked to another member", () => {
    expect(() =>
      decideMemberAccountLink({
        auth: {
          uid: "uid-1",
          email: "arthur@example.com",
          emailVerified: true,
        },
        members: [
          {id: "member-1", email: "arthur@example.com"},
        ],
        existingAccount: {
          memberId: "member-2",
          role: "member",
        },
      }),
    ).toThrow("ACCOUNT_ALREADY_LINKED");
  });

  it("preserves an existing admin link as a valid idempotent link", () => {
    expect(
      decideMemberAccountLink({
        auth: {
          uid: "admin-uid",
          email: "arthur@example.com",
          emailVerified: true,
        },
        members: [
          {id: "arthur", email: "arthur@example.com"},
        ],
        existingAccount: {
          memberId: "arthur",
          role: "admin",
        },
        existingClaim: {
          uid: "admin-uid",
        },
      }),
    ).toEqual({
      status: "linked",
      memberId: "arthur",
    });
  });
});
