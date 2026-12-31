# @bananaworld/org-contract

THE single shared consumption contract for the Bananaworld estate's central org layer
(`org.*` on the shared Supabase Postgres). Extracted from Org Admin at **EPIC-008-M005**
(DECISION-GATE-013); it replaces the four hand-mirrored implementations that previously
lived in org-admin, Bananaworld-DC, Bananaworld-CRM and Bananaworld-RMS.

## What it carries

- **Identity resolution** — `resolveIdentity` (FROZEN, API-IDENT-001) + the low-level
  `org.person` reads. On a narrowed login (no `org.person.email` privilege) the reads return
  `email: null`, the picker searches by name only, and the by-email reads throw
  `PersonEmailNotVisibleError` (v0.11.0, see below).
- **Paged people read** (v0.10.0) — `pagePersonsByIds`: one page of the CALLER's own ids
  (`{rows,total,offset}`, name order, literal search, max 200 a page). It returns only ids the
  caller named, so it cannot enumerate the estate directory.
- **Person access status** (v0.8.0) — `getPersonAccessStatus` / `getPersonAccessStatuses`
  → `{status, hasLogin, pinSet}`: the one read that answers *"can this person actually get
  in, and how?"* Backs the **Login / PIN status chips** every app's user-admin screen shows
  (estate user-management strategy Rule 1/Rule 6), so "granted a role but never given a
  login" is visible at the point of granting instead of surfacing as a generic login error.
  Read-only and identity-only — **provisioning is NOT in this package**: minting a login,
  issuing a setup link and revoking sessions live exclusively in Org Admin, the estate's
  sole account desk (strategy Rule 2).
- **Master reads** — `readMaster` (FROZEN, API-MASTER-001) over the `org.v_master_*`
  boundary views, the per-app least-privilege scope matrix, and the DEV-stub source.
- **The station-PIN auth flow** — bcrypt verify, the keyed `pin_lookup` blind index
  (M002), per-station self-expiring lockout (DECISION-IMPL-005), session open/close
  (`auto_logoff` / `logout`), the station-bound JWT, and PIN issuance/reset.
- **UUID-keyed master-overlay helpers** — the M004 link-key doctrine
  (`readCentralMasterIdentities` / `foldCentralIdentity` / `overlayCentralPicker`,
  loud-but-degraded fail semantics).
- **The Estate Station Directory read** — `org.v_estate_station` (DECISION-GATE-008),
  fail-open.
- **The estate audit standard** + the `org.audit_write_app` app-path writer.

## How consumers install it

The design-system distribution pattern — a git dependency pinned to a FULL commit SHA
(never `github:` shorthand — it resolves over SSH and breaks CI):

```jsonc
"@bananaworld/org-contract": "git+https://github.com/Christoph-Gouws/bananaworld-org-contract.git#<full-40-char-sha>"
```

Next.js consumers add it to `transpilePackages` (the package ships raw TypeScript `src/`,
no build step).

## Configuration (no process.env inside the package)

Call once at startup, before any contract call:

```ts
import { configureOrgContract } from "@bananaworld/org-contract";

configureOrgContract({
  stationPinLookupSecret: () => requiredEnv("STATION_PIN_LOOKUP_SECRET"), // byte-identical estate-wide
  stationTokenSecret: () => requiredEnv("SUPABASE_JWT_SECRET"),
  mastersMode: () => (process.env.ORG_MASTERS_MODE === "stub" ? "stub" : "central"),
  isProductionEnv: () => process.env.ORG_ENV !== "dev",
});
```

Everything defaults FAIL-CLOSED: unset secrets throw at use; an unconfigured environment
is treated as production (so the DEV stub is refused — AG-ADR-006).

## Signed offline capture + the drain session (v0.9.0)

A registered floor device signs each queued action with its own ECDSA P-256 key; the server
replays a drained action under a confined drain session (packhouse TA-OFF-008 / STI-DEV-005 /
API-OFF-001). The package holds the shared rules and the credential; the device list, the
per-token record and the drain endpoint stay with the host.

- `@bananaworld/org-contract/signed-capture` — browser-safe (WebCrypto only): `signCapture`,
  `captureMessage` (`bw-capture-v1\n` + canonical JSON), `verifyCaptureDeviceSignature`,
  `decideCaptureAcceptance` (server clock, grace 0–90 min after the SERVER-recorded expiry,
  revocation + offline sign-out sequence, dating clamped to the token's validity).
- `@bananaworld/org-contract/drain-session` — server only: `verifySignedCapture` (device
  registered → floor-token signature → same device → device signature; the person comes from the
  token only), `mintDrainSession` (≤ 300 s, `bw_session: "drain"`, audience `bw-drain`),
  `verifyDrainSession`, `isDrainSession`, `drainSessionDbClaims`.
- Optional config: `captureTokenKey`, `drainSessionSecret` (no defaults; the drain secret must
  differ from `stationTokenSecret` and `captureTokenKey`).
- Refusal codes: `capture_expired`, `capture_token_revoked`, `capture_signature_invalid`,
  `device_not_registered`, and `drain_session_confined` for the host to return on every other
  endpoint.

## Narrowed logins and email (v0.11.0) — behaviour change

Release notes for CR-ORG-CONTRACT-005 (companion of CR-ORGADMIN-014, which narrows who may read
`org.person.email`). **Postgres checks column privileges when it parses a statement**, so a SELECT
that names `email` fails outright for a role without that privilege. From v0.11.0 every person
read first asks the database, on its own connection, whether the current role may read email
(`has_column_privilege(current_user, 'org.person', 'email', 'SELECT')`, asked fresh on every call,
never cached across pooled transactions), then runs the statement that role can run.

- **Role may read email (every role that exists today):** nothing changes. The same statement runs
  and returns the same rows. The only difference is one extra catalog-only round trip per call.
- **Role may NOT read email (a narrowed login):**
  - `findPersonById`, `findPersonsByIds`, `findPersonByAuthId`, `findPersonsByAuthIds` return the
    same person with `email: null`.
  - `findPersonByLogin` still fails with Postgres `42501`, unchanged: `login` is withheld as well,
    and it has no caller in any consumer.
  - `findPersonByEmail` and `findActivePersonByEmail` **throw `PersonEmailNotVisibleError`**
    before any read. They never return a silent `null`, which would read as "no such person".
    The message never echoes the looked-up address.
  - `listPersons` searches by **name only** and returns `email: null`. It never throws for this
    reason. A query that matches only an email address returns `[]`.
  - `pagePersonsByIds` is unchanged (it never read email).
  - `resolveOpenStationSession` returns `email: null` (the caller's email bridge finds no grant
    and falls back to its authorised actor, as it does for a person with no email).
- **New export:** `PersonEmailNotVisibleError` (root barrel and `./person-read`).
- **New subpath exports (additive, on `./person-read`):** `findPersonByIdNoEmail` and
  `findPersonsByIdsNoEmail`, email-free reads with no probe (one query each). `access-status` uses
  them, so its statement count is unchanged.
- **No consumer pin moves in this release.** Packhouse (XSYS-PH-005) and DC (XSYS-DC-014) re-pin
  against the **merged** main sha, never a branch sha.
- **Deploy order (CR-ORGADMIN-014):** this release ships first. CR-ORGADMIN-014's column
  narrowing is applied to production only after v0.11.0 and the Packhouse and DC pin bumps are
  live. Until then every role still holds table-level SELECT, so every caller sees today's rows.
- **Pool caveat:** if a caller passes a `Pool`, the probe and the read may run on two pooled
  connections. That is harmless when every pooled connection logs in as the same role, which is
  how every consumer is set up today. A caller that uses session-level `SET ROLE` on pooled
  connections must pass one client.
- **No `org.*` change.** The narrowing migration is owner-applied in CR-ORGADMIN-014.

## Release 0.11.1 — internal tidy-up

0.11.1 — internal tidy-up, no behaviour or export change; no consumer needs to re-pin (CR-ORG-CONTRACT-003).
The one id-list rule (valid, de-duplicated person ids) is now written once, as an internal helper.

## Release 0.12.0 — one new history word

0.12.0 adds one word to the estate history standard: `login_email_change` (CR-ORG-CONTRACT-006,
for XSYS-CONTRACT-003). It is appended LAST to `AUDIT_ACTIONS`, so the 19 existing words keep
their spelling, order and positions. Reader-facing label: **"Sign-in email changed"** (carried in
the JSDoc in `src/audit/standard.ts`; the package has no label map).

- **Who emits it:** Org Admin only, the estate's sole login minter. Nothing records this word
  until CR-ORGADMIN-023 ships; no screen or behaviour changes in any app from this release alone.
- **The live CHECK:** `org.audit_log.action` is recreated with this word by Org Admin's migration
  in CR-ORGADMIN-023 (owner-applied). This package only describes the target, in its stand-in.
- **Consumers:** no re-pin is needed unless you emit the word or exhaustively label every action.
  Org Admin re-pins in CR-ORGADMIN-023, against the MERGED v0.12.0 sha, not a branch sha.
- Additive only: no export name changed, no default changed, `ORG_CONTRACT_VERSION` untouched.

## Release 0.13.0 — the company's registered address

`readMaster` for `legal_entity` now also returns `registered_address` (XSYS-CONTRACT-004): nullable
text that may be several lines. Print it with its line breaks. No filter key is added.

- 🔴 **Do not move to this version against a database without Org Admin migration
  `20261231000001`.** Every company read would fail, not just the address. This covers production,
  staging, local and CI databases, including hand-built stand-ins of
  `org.v_master_legal_entity`, which must gain the column when their app re-pins.
- **Org Admin's parity helper**, `tests/integration/_helpers/masters.ts`, must gain
  `registered_address` in the **same commit** that later moves its pin.
- **No consumer pin moves in this release.** Only apps that need the address have to move. Pin the
  **merged** sha on main, never a branch sha.
- Additive only: no field removed, no default changed, no export changed.

## Freeze discipline

API-IDENT-001 / API-MASTER-001 remain frozen (AG-ADR-010). From M005 the discipline lives
on the pinned SHA: a contract change is a deliberate version bump adopted by PR in every
consumer — CI in each consumer repo proves the swap, and the boundary views' shapes are
additionally pinned by each consumer's own seam tests.

## Tests

- `pnpm test:unit` — pure logic (no DB).
- `pnpm test:integration` — against a THROWAWAY Postgres (`TEST_DATABASE_URL`); the suite
  creates a minimal `org.*` stand-in schema and DROPS IT. **Never point this at a shared
  database** (estate rule ENV-DEV-002).
