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

## Presentation and member entrance

- `PublicLayout` owns the public header, visible navigation, footer and scroll restoration.
- `AuthPageLayout` supplies the shared authentication presentation; authentication logic stays in the pages and auth feature.
- `styles/public-layout.css` styles the public shell; `styles/public-pages.css` holds common public page measurements and finishes. Page composition belongs in its own stylesheet, such as `home.css`.
- Public styles are scoped to `.public-site` so they do not change member or administrator screens.
- `MemberEntryLoader` delegates the fresh-login entrance to `components/emerald/EmeraldEntrance`. Authentication rehydration must not replay it.
- The emerald component owns playback and resource cleanup. Camera framing, lighting, backdrop and volume optics are separate modules. The production model is `public/models/la-esmeralda.glb`.
- Reduced motion, the skip action and bounded loading/playback prevent the entrance from blocking access.

Experimental previews and rollback copies are not production source. Local backups are ignored by Git, ESLint and the unit-test command. Keep only production assets under `public/`, because Vite copies that directory into the deployment.

Before delivery, run `npm run lint`, `npm run build` and `npm run test:unit`. Check formatting only for the changed files when unrelated work already exists in the checkout. Firebase emulator and authenticated acceptance checks remain separate from the unit suite.

## Member workspace and radio

`MemberIdentityGate` verifies the account-to-member link before mounting personal-data loaders. A verified administrator without a member link receives an administrative landing state. It does not receive invented profile data or bypass backend authorization.

`MemberSpaceShell`, `MemberProfileView`, `MemberLegajoView` and `AdminWorkspace` are presentation components. Route pages own their hooks and mutations. The radio is mounted once in `AppLayout`, outside the changing route outlet, and keyed by the authenticated user id.

The radio accepts validated HTTPS YouTube video or playlist links and constructs its own official embed URL. The video and YouTube controls remain visible; closing the radio removes the player and stops playback. Nothing plays automatically. Radio playlists are stored locally in the browser under a per-account key; cross-device synchronization and multiplayer synchronized playback are not implemented.

The admin workspace loads catalog, event and store tools when needed, and preserves previously opened panels while switching sections. Personal member records and counts come from existing authorized services. The heavy 3D entrance is lazy-loaded after fresh login, rather than alongside the login form.

Public activity is based on published events and open tables. Date comparisons respect each event's timezone. Calendar exports preserve local dates and timezone identifiers, normalize legacy UTC records and escape and fold ICS text. UTC records are displayed in the declared event timezone with a 24-hour clock. Public loading states offer retry after a bounded wait; a late successful response may still recover the page.

Account services are imported after verified authentication, and the home activity component is lazy-loaded after the visual shell. The radio repeat setting is captured when a track is loaded, so changing the preference does not reload an already playing iframe.

The station launcher appears in member areas. An open station stays visible when the user visits public tables or events; a closed station stays hidden on public pages. Logout unmounts the station and stops playback.


## Campaign workspace

The member route `/campanas` and the admin Campañas section share a lazily loaded workspace. Admins create campaigns and assign an active member as director. The director manages their campaign metadata, roster, Argentina local session agenda, shared journal and archive status. Linked active participants can read their campaigns and submit only their own RSVP.

`campaignWorkspace` is a verified-auth callable. `functions/src/campaigns/policy.ts` contains validation and access decisions; the service validates stored account roles and member status and rechecks actor identity inside write transactions. Participant IDs are bounded to 30, including the director. Campaigns and subcollections use server access only; the existing catch-all Firestore deny rule remains unchanged.

Private notes live at `campaigns/{id}/private/master`. They are returned only to the assigned director, including when the director happens to be an admin. Other admins and participants never receive that field or document. Changing the assigned director transfers campaign-note access to the newly assigned member.

Lists are currently bounded to 200 campaigns and the latest 100 sessions and journal entries. Session times use Rosario / Argentina local time. Campaign RSVPs are separate from weekly-table reservation and attendance records; there is no automatic synchronization. Character sheets, uploads, campaign playlists and notifications are later phases. No production deployment is performed by this local implementation.


## Imported Drive library

The 2,803 PDFs in the supplied Drive folder remain in Drive. Import writes no binary to Firebase Storage and creates no imported Firestore book records. `public/data/drive-library-catalog.json` is compact static metadata, cached in the browser and merged with existing admin-managed Firestore books. Filtering is local and rendering is limited to 24 books initially. Unknown author/language/cover fields are left blank; titles are normalized from filenames and system grouping follows the top-level source folder. Categories are inferred conservatively from filenames and can require editorial review.

`functions/src/library/driveCatalog.json` supplies the file-ID allowlist. The production reader uses `api/library/read.ts` on Vercel, backed by `server/library/readDrivePdf.ts`. Authorization verifies the Firebase token with Identity Toolkit and reads the account using that user's token, preserving Firestore rules. Successful authorization is reused in memory for at most 15 seconds, bounded by token expiration; failed checks are never cached. Token digests isolate accounts/projects and each worker retains at most 128 entries. Role or status changes can take up to 15 seconds to affect an already verified token. Admins are permitted; members require a linked active institutional record. Unknown books, visitors, unverified accounts and inactive members are denied. No Firebase Admin credentials, additional Firestore permissions or Blaze plan are required.

`drivePdfTransport.ts` feeds authenticated byte ranges to the existing PDF.js canvas reader. The reader uses 256 KiB chunks to reduce round trips. Requests are limited to 1 MiB, responses are private/no-store, source lengths are checked, and account changes or closing the native dialog abort requests. Drive's iframe and external-link controls are not used. No full PDF is stored in Firebase or the project. Vite runs the same endpoint through a development-only middleware, with localhost routing when the Firebase emulators are enabled.

The source Drive folder remains publicly readable by agreement. This protects reading through the site, not the original source links or copying by an authorized reader. Availability and download quotas remain subject to Google Drive. Site requests also consume Vercel transfer/execution and Firebase authentication/database quotas; this implementation does not guarantee unlimited free usage. Existing Firebase-managed PDFs still use their original reader endpoint.

## Code quality verification (13 October 2026)

- Runtime catalog data is validated by `parseMerchProduct` before it enters the public store or cart. Variant identifiers must be unique; stock and ARS prices must be nonnegative safe integers.
- WhatsApp inquiries are built by a pure, tested `buildWhatsAppOrderUrl`; only an international number of 10–15 digits is accepted. Messages contain real newlines, and composing a link does not reserve stock or place an order.
- Cart increments are capped inside the state update, including queued clicks.
- Drive reader responses and failures are associated with both account UID and book ID. Changing either cannot display a previous target. Network and missing-book failures are distinguished from authorization failures.
- The static Drive catalog uses HTTP revalidation, with an in-memory promise cache for the current page lifetime. It stores no PDF binaries in Firebase.
- `vitest.config.ts` centrally excludes local backup copies and compiled functions. Emulator tests must use separate test project namespaces, never the actual application namespace.
- `functions/lib` is compiled output and is ignored by Git. Source remains in `functions/src`.
- Backend TypeScript lint does not mandate JSDoc on every function or duplicate parameter types already expressed in TypeScript. Behavioral/security documentation remains appropriate for public operations and invariants. Runtime validation, type checking, no-explicit-any and existing semantic lint rules remain enabled; code line width is 100, excluding URLs/string literals.
- Verification completed: frontend and backend lint/build, backend test type checking, 567 unit tests, and 153 emulator checks across reservations, campaigns, library access and Firestore rules. Build still reports large optional 3D/PDF-related chunks. Production deployment and prolonged real-user acceptance were not part of this audit.
