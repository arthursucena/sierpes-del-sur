import {getFirestore} from "firebase-admin/firestore";
import {
  CallableRequest,
  HttpsError,
  onCall,
} from "firebase-functions/v2/https";

import {LinkMemberAccountDecision} from "./linkMemberAccount";
import {
  LinkMemberAccountRequest,
  linkMemberAccountService,
} from "./linkMemberAccountService";

type LinkService = (
  request: LinkMemberAccountRequest,
) => Promise<LinkMemberAccountDecision>;

/**
 * Handles the trusted account-linking boundary.
 *
 * Identity is derived exclusively from the verified authentication token.
 * Caller-provided data cannot select a member id or application role.
 *
 * @param {CallableRequest<unknown>} request Callable Firebase request.
 * @param {LinkService} linkService Trusted member-linking service.
 * @return {Promise<LinkMemberAccountDecision>} Linking result.
 */
export async function handleLinkMemberAccount(
  request: CallableRequest<unknown>,
  linkService: LinkService,
): Promise<LinkMemberAccountDecision> {
  if (!request.auth) {
    throw new HttpsError(
      "unauthenticated",
      "Authentication is required.",
    );
  }

  const email = request.auth.token.email;
  const emailVerified = request.auth.token.email_verified === true;

  if (typeof email !== "string" || !emailVerified) {
    throw new HttpsError(
      "failed-precondition",
      "A verified email address is required.",
    );
  }

  try {
    return await linkService({
      uid: request.auth.uid,
      email,
      emailVerified,
    });
  } catch (error) {
    if (!(error instanceof Error)) {
      throw new HttpsError("internal", "Account linking failed.");
    }

    switch (error.message) {
    case "MEMBER_ALREADY_CLAIMED":
      throw new HttpsError(
        "already-exists",
        "This member identity is already linked.",
      );

    case "ACCOUNT_ALREADY_LINKED":
      throw new HttpsError(
        "failed-precondition",
        "This account is already linked to another member.",
      );

    case "INVALID_EXISTING_ACCOUNT":
    case "INVALID_EXISTING_CLAIM":
      throw new HttpsError(
        "failed-precondition",
        "Existing account-linking data is invalid.",
      );

    case "UNAUTHENTICATED":
      throw new HttpsError(
        "unauthenticated",
        "Authentication is required.",
      );

    case "EMAIL_NOT_VERIFIED":
      throw new HttpsError(
        "failed-precondition",
        "A verified email address is required.",
      );

    default:
      throw new HttpsError("internal", "Account linking failed.");
    }
  }
}

/**
 * Links the authenticated Firebase account to its club member identity.
 */
export const linkMemberAccount = onCall(async (request) =>
  handleLinkMemberAccount(
    request,
    (linkRequest) => linkMemberAccountService(
      getFirestore(),
      linkRequest,
    ),
  ),
);
