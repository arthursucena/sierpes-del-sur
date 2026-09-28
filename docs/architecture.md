# Architecture

## Purpose

Sierpes del Sur is structured as a public website with an authenticated
member and administration layer.

The architecture favors explicit domain boundaries, small modules and
predictable data flow over unnecessary abstraction.

## Source structure

- `app/` — application-level configuration, routing and providers.
- `components/` — reusable presentation and layout components.
- `features/` — business capabilities grouped by domain.
- `pages/` — route-level page composition.
- `services/` — external infrastructure integrations.
- `styles/` — global styles and design foundations.
- `types/` — types shared across multiple domains.
- `utils/` — genuinely generic utilities.

## Initial domains

- `auth` — authentication and authorization flows.
- `events` — past and upcoming club events, including event presentation.
- `members` — member profiles and legajos.
- `merchandise` — merchandise from club events.
- `weekly-tables` — recurring and scheduled tabletop RPG sessions.

Rosario Juega Rol is a central part of the public experience. Its final
domain boundary will be defined from the real content requirements rather
than introducing an abstraction prematurely.

## Dependency direction

UI → feature hooks/services → infrastructure services → external systems

React components should not contain direct Firestore access.

## Growth principle

Future capabilities such as attendance hardware integration, campaign
archives or a broader RPG platform must be introduced as independent
domains when their requirements are defined. They should not be coupled
prematurely to the initial website.
