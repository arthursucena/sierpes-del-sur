import {Firestore} from "firebase-admin/firestore";

import {
  decideMemberAccountLink,
  ExistingAccount,
  LinkMemberAccountDecision,
  MemberCandidate,
  MemberClaim,
  normalizeEmail,
} from "./linkMemberAccount";

export interface LinkMemberAccountRequest {
  uid: string;
  email: string;
  emailVerified: boolean;
}

export type LinkMemberAccountResult =
  | LinkMemberAccountDecision
  | {status: "visitor-created"};

/**
 * Links a verified Firebase account to its matching club member.
 *
 * Member discovery is based exclusively on the verified authentication
 * email. The caller never supplies a member id or application role.
 *
 * @param {Firestore} firestore Trusted Admin Firestore instance.
 * @param {LinkMemberAccountRequest} request Authenticated account identity.
 * @return {Promise<LinkMemberAccountResult>} Linking result.
 */
export async function linkMemberAccountService(
  firestore: Firestore,
  request: LinkMemberAccountRequest,
): Promise<LinkMemberAccountResult> {
  const normalizedEmail = normalizeEmail(request.email);

  const memberSnapshot = await firestore
    .collection("members")
    .where("email", "==", normalizedEmail)
    .limit(2)
    .get();

  const members: MemberCandidate[] = memberSnapshot.docs.map((document) => ({
    id: document.id,
    email: String(document.get("email")),
  }));

  const discoveryDecision = decideMemberAccountLink({
    auth: {
      uid: request.uid,
      email: normalizedEmail,
      emailVerified: request.emailVerified,
    },
    members,
  });

  if (discoveryDecision.status === "duplicate-member") {
    return discoveryDecision;
  }

  if (discoveryDecision.status === "no-member") {
    const accountReference = firestore.collection("accounts").doc(request.uid);

    return firestore.runTransaction(async (transaction) => {
      const accountSnapshot = await transaction.get(accountReference);

      if (accountSnapshot.exists) {
        const roleValue = accountSnapshot.get("role");

        if (
          roleValue !== "visitor" &&
          roleValue !== "member" &&
          roleValue !== "admin"
        ) {
          throw new Error("INVALID_EXISTING_ACCOUNT");
        }

        return {status: "visitor-created"} as const;
      }

      transaction.create(accountReference, {
        email: normalizedEmail,
        role: "visitor",
      });

      return {status: "visitor-created"} as const;
    });
  }

  const memberId = discoveryDecision.memberId;
  const accountReference = firestore.collection("accounts").doc(request.uid);
  const memberReference = firestore.collection("members").doc(memberId);
  const claimReference = firestore
    .collection("memberAccountClaims")
    .doc(memberId);

  return firestore.runTransaction(async (transaction) => {
    const [accountSnapshot, memberDocument, claimSnapshot] =
      await Promise.all([
        transaction.get(accountReference),
        transaction.get(memberReference),
        transaction.get(claimReference),
      ]);

    if (!memberDocument.exists) {
      return {status: "no-member"} as const;
    }

    const currentMemberEmail = memberDocument.get("email");

    if (
      typeof currentMemberEmail !== "string" ||
      normalizeEmail(currentMemberEmail) !== normalizedEmail
    ) {
      return {status: "no-member"} as const;
    }

    let existingAccount: ExistingAccount | undefined;

    if (accountSnapshot.exists) {
      const memberIdValue = accountSnapshot.get("memberId");
      const roleValue = accountSnapshot.get("role");

      if (
        typeof memberIdValue !== "string" ||
        (roleValue !== "member" && roleValue !== "admin")
      ) {
        throw new Error("INVALID_EXISTING_ACCOUNT");
      }

      existingAccount = {
        memberId: memberIdValue,
        role: roleValue,
      };
    }

    let existingClaim: MemberClaim | undefined;

    if (claimSnapshot.exists) {
      const claimUid = claimSnapshot.get("uid");

      if (typeof claimUid !== "string") {
        throw new Error("INVALID_EXISTING_CLAIM");
      }

      existingClaim = {uid: claimUid};
    }

    const transactionDecision = decideMemberAccountLink({
      auth: {
        uid: request.uid,
        email: normalizedEmail,
        emailVerified: request.emailVerified,
      },
      members: [{
        id: memberDocument.id,
        email: currentMemberEmail,
      }],
      existingAccount,
      existingClaim,
    });

    if (!accountSnapshot.exists) {
      transaction.create(accountReference, {
        email: normalizedEmail,
        memberId,
        role: "member",
      });
    }

    if (!claimSnapshot.exists) {
      transaction.create(claimReference, {
        uid: request.uid,
      });
    }

    return transactionDecision;
  });
}
