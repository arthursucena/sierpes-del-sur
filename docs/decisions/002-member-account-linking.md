# ADR 002 — Member and account linking

## Status

Accepted.

## Context

A Sierpes del Sur member and an application account represent different concepts.

A member is a club identity and may exist without application credentials. An account
represents authenticated access to the web application.

Members are registered by administrators. Members may later choose to create their own
application account.

The system must not allow a client to claim an arbitrary member record.

## Decision

Member registration and account registration remain independent.

The intended access flow is:

1. An administrator creates a member record.
2. The person creates an account with email and password.
3. Firebase Authentication verifies ownership of the email address.
4. Only a verified account may attempt to link to an existing member.
5. The verified authentication email must match the member email.
6. A member may be linked to at most one account.
7. An account may be linked to at most one member.
8. A client must never be allowed to choose an arbitrary `memberId` and persist it directly.
9. Duplicate member emails must not be resolved automatically.
10. Creating an application account does not create club membership.

## Security boundary

Firestore Security Rules remain authoritative for direct database access.

The operation that establishes the relationship between an authenticated account and a
member must execute through a trusted server-side boundary capable of validating the
authenticated identity and performing the link atomically.

The browser must not receive permission to create or modify privileged account fields such
as `role` or `memberId`.

## Consequences

Historical and inactive members can exist without Firebase Authentication accounts.

Authentication credentials can be managed independently from the club roster.

Future RFID cards, event participation and club history remain attached to the stable member
identity rather than to authentication credentials.

Account registration can be introduced without weakening the existing member security model.
