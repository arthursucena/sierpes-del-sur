export type LinkMemberAccountDecision =
  | {status: "linked"; memberId: string}
  | {status: "no-member"}
  | {status: "duplicate-member"};

export interface LinkMemberAccountContext {
  uid?: string;
  email?: string;
  emailVerified: boolean;
}

export interface MemberCandidate {
  id: string;
  email: string;
}

export interface ExistingAccount {
  memberId: string;
  role: "member" | "admin";
}

export interface MemberClaim {
  uid: string;
}

/**
 * Normalizes an email address for deterministic member matching.
 *
 * @param {string} email Email address to normalize.
 * @return {string} Normalized email address.
 */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Evaluates whether an authenticated account may link to a member.
 *
 * This function is intentionally free of Firebase side effects so the
 * security invariants can be tested independently from infrastructure.
 *
 * @param {object} input Account, member, and claim state to evaluate.
 * @return {LinkMemberAccountDecision} Result of the linking decision.
 */
export function decideMemberAccountLink(input: {
  auth: LinkMemberAccountContext;
  members: MemberCandidate[];
  existingAccount?: ExistingAccount;
  existingClaim?: MemberClaim;
}): LinkMemberAccountDecision {
  const {
    auth,
    members,
    existingAccount,
    existingClaim,
  } = input;

  if (!auth.uid) {
    throw new Error("UNAUTHENTICATED");
  }

  if (!auth.emailVerified || !auth.email) {
    throw new Error("EMAIL_NOT_VERIFIED");
  }

  const normalizedEmail = normalizeEmail(auth.email);

  const matchingMembers = members.filter(
    (member) => normalizeEmail(member.email) === normalizedEmail,
  );

  if (matchingMembers.length === 0) {
    return {status: "no-member"};
  }

  if (matchingMembers.length > 1) {
    return {status: "duplicate-member"};
  }

  const member = matchingMembers[0];

  if (existingAccount && existingAccount.memberId !== member.id) {
    throw new Error("ACCOUNT_ALREADY_LINKED");
  }

  if (existingClaim && existingClaim.uid !== auth.uid) {
    throw new Error("MEMBER_ALREADY_CLAIMED");
  }

  return {
    status: "linked",
    memberId: member.id,
  };
}
