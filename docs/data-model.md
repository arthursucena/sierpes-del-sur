# Data model

This document describes the application domain independently from its
persistence implementation.

## Member

Represents a person registered in Sierpes del Sur.

A member has a stable identity. Attendance, event roles and future integrations
reference the member instead of duplicating personal information.

## Member participation

Represents the participation of a member in an event.

A participation can contain one or more roles, such as player, game master,
assistant or staff. Attendance may initially be registered manually and can
later originate from an RFID integration without changing the member model.

## Event

Represents a club event.

Events can be drafted before publication and retained after completion as part
of the historical archive. Flagship events can receive distinct presentation
without requiring a separate persistence model prematurely.

## Weekly table

Represents a recurring tabletop RPG table offered by the club.

The table records the RPG system, game master, schedule, capacity and whether
it is appropriate for beginners.

Weekly recurring schedules use the ISO weekday convention: `1` is Monday and
`7` is Sunday. This convention is part of the domain model and must not depend
on JavaScript `Date.getDay()` semantics.

## Table reservation

Represents a request to participate in a weekly table.

A reservation belongs to one weekly table and one requester. A requester may be
an authenticated member or, when the guest flow is introduced, a guest with the
minimum contact information required by the club.

Reservation status is independent from the weekly table status and may be
`pending`, `confirmed`, `waitlisted` or `cancelled`.

For authenticated members, identity must be derived from the trusted account
link rather than from a client-provided member identifier. Repeated active
requests from the same member for the same table must not create duplicate
reservations.

Only confirmed reservations consume table capacity. Available seats are derived
from capacity and confirmed reservations rather than stored as a manually
editable value.

## Merchandise item

Represents merchandise available from club activities and previous events.

The initial model supports catalog and availability management. Checkout and
online payment are intentionally outside the domain until the club's sales
workflow is defined.

## Authentication

Authentication identity and club membership are related but distinct.

An authenticated account may reference a member record. Application roles
control access to authenticated and administrative functionality.

A member record does not require an authentication account. Administrators may
register club members independently from granting access to the application.
Creating a member must not implicitly create credentials or application roles.

## Future integrations

RFID attendance should create or update participation records rather than
introducing a parallel attendance model.

Campaign archives and broader VTT functionality are intentionally outside the
initial website domain.

## Member account linking

A `Member` is the stable club identity. An `Account` is an authentication and authorization
identity.

A member may exist without an account. Creating an account does not create membership.

A member account link requires ownership of a verified email address matching the member
record. The client must not be able to assign itself an arbitrary `memberId` or application
role.

The final link must be established through a trusted server-side operation and must prevent
multiple accounts from claiming the same member.

If multiple member records share the same email, automatic linking must stop and require
administrative resolution.
