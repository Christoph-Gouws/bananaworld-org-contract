# CR-ORG-CONTRACT-005: Logic plan — person reads stop asking for email on a narrowed login (XSYS-CONTRACT-002, v0.11.0)

> Companion of **CR-ORGADMIN-014** (narrowing who can see staff emails; owner approved 2026-12-01, owner ruling: Packhouse picker names only). The spec is that change's plan §2b (`worktrees/CR-ORGADMIN-014/runs/current/logic-plan/CR-ORGADMIN-014.md:80-89`). **This release ships first**; CR-ORGADMIN-014's migration goes to production only after v0.11.0 and the Packhouse and DC pin moves are live (CR-ORGADMIN-014 §2d).
> Planned 2026-12-01 · Solution Architect (lead) + QA and Test (planning) · Change Runner, headless.
> **This session only planned. Nothing was built, run or tested.** No source document, register, archive or other repo was edited.

<!-- OWNER-BRIEF-START -->
**What you'll get.** This is the groundwork that has to go out before staff email addresses are hidden from most of our apps. Today, the shared people lookup that every app uses always asks for the email address. Once emails are hidden, that would make the lookup fail outright, and screens across the Packhouse and distribution centre would break. After this change the lookup first checks whether it is allowed to see emails. If it isn't, it still returns the person's name and status, with the email left blank. The "add a person" search then matches on names only, as you ruled. Looking someone up *by* email where emails are hidden now stops with a clear "can't check emails here" message, not a misleading "no such person".

**Please confirm.** The finished copy gets version 0.11.0, marked only after it is approved and merged.

**Not included.** Actually hiding the emails (that is the staff-admin job, which runs after this). Any screen change (the Packhouse picker is its own job). Nothing moves any app onto the new version.

**Risks.** Low. Until emails are actually hidden, every app sees exactly what it sees today. Each lookup does one extra tiny check, which is too small to notice.
<!-- OWNER-BRIEF-END -->

---

## 0. Orientation (verified this session)

| Fact | Where |
|---|---|
| Package is at **0.10.0** (`package.json:3`); last change CR-ORG-CONTRACT-004 (change-04). No epic or milestone is open. This change lands in **`runs/change-05/`**. | `runs/current/SESSION_HANDOVER.md`; `runs/` listing (change-01, -02, -04) |
| The shared `SELECT` names `email` (`person-read.ts:33-35`). It is used by `findPersonById` (:49), `findPersonsByIds` (:59), `findPersonByEmail` (:75), `findPersonByLogin` (:85), `findPersonByAuthId` (:107), `findPersonsByAuthIds` (:120). `findActivePersonByEmail` (:96) delegates to `findPersonByEmail`. | `src/identity/person-read.ts` |
| `listPersons` selects **and searches** `email` (`:198-207`). | same |
| `pagePersonsByIds` uses `PAGE_PERSONS_SQL`, which reads no email. | `src/identity/page-persons-sql.ts` |
| Postgres checks column privileges at **parse** time. Any statement that names `email` (in the select list, `where`, `like`, or a whole-row reference like `to_jsonb(p)`) fails with `42501` for a role without that column privilege, whatever the caller does with the value. So **two statements are unavoidable**: a probe, then the right SELECT. There is no single-statement trick, and catch-and-retry would abort the caller's transaction (PH and DC run these reads inside `SET LOCAL ROLE` transactions). | Postgres semantics; CR-ORGADMIN-014 §2b |
| The narrowed grant CR-ORGADMIN-014 will apply: `select (id, full_name, status, auth_user_id, home_legal_entity_id)` to `authenticated` and `estate_consumer`. So the email-free SELECT (`id, full_name, home_legal_entity_id, status, auth_user_id`) is fully readable on the narrowed role. | CR-ORGADMIN-014 plan :66-73 |
| Root barrel re-exports the person reads by name (`src/index.ts:74-92`); `./person-read` is already a subpath export (`package.json:61-64`). | |
| No `CHANGELOG`; release notes live as dated README sections (v0.9.0 precedent, `README.md:65`). No `governance/CROSS_SYSTEM_CHANGE_REGISTER.md` in this repo. No project `CONTEXT.md` / `ANCHORS.md` / `FOUNDATION_QUICKREF.md`. | glob |
| Integration harness: throwaway Postgres via `TEST_DATABASE_URL`, stand-in `org.person` with `email` and `login` (`tests/integration/setup.ts:43-52`). CI runs it against `postgres:17` as a superuser, so a test can `create role`. | `tests/integration/setup.ts`; `.github/workflows/ci.yml` (CR-004 §0) |
| `ORG_CONTRACT_VERSION` is still `"0.4.2"` (`src/index.ts:28`). Known drift debt, carried forward, not touched. | `runs/change-02/technical-debt.md` |

## 1. What the request asks, and how it maps

| # | Required behaviour | Plan |
|---|---|---|
| 1 | `find*` reads return `email: null` when the role lacks the email privilege | probe → full SELECT or email-free SELECT (`null::text as email`); `toPerson` unchanged |
| 2 | `findPersonByEmail` / `findActivePersonByEmail` throw `PersonEmailNotVisibleError` on a narrowed role | probe → throw **before** any SELECT; `findActivePersonByEmail` inherits it by delegation |
| 3 | `listPersons` on a narrowed role searches by name only, returns `email: null`, never errors | probe → name-only statement with the **same parameter positions** |
| 4 | `pagePersonsByIds` unchanged | not touched |
| 5 | Contract tests with a real narrowed role | new integration file, §6 |
| — | Release v0.11.0 with release notes naming the behaviour change | `package.json` + README section |

## 2. Data model + scoping

### 2.1 The probe (new, module-private)

```ts
const EMAIL_VISIBLE_SQL =
  "select has_column_privilege(current_user, 'org.person', 'email', 'SELECT') as email_visible";

/** Asked fresh on EVERY call, on the connection the caller passed — never cached: the role
 *  differs per pooled transaction (SET LOCAL ROLE). Only an explicit `false` narrows. */
async function emailVisible(db: Queryable): Promise<boolean> {
  const { rows } = await db.query(EMAIL_VISIBLE_SQL);
  return rows[0]?.email_visible !== false;
}
```

- **`current_user`**, not `session_user`: under `SET LOCAL ROLE authenticated` (PH, DC) `current_user` is `authenticated`, which is the role the next statement's privilege check uses. `has_column_privilege` counts a table-level grant and inherited membership (e.g. `estate_consumer`) the same way the parser does.
- **Only an explicit `false` narrows (fail-safe-to-today).** Real Postgres always returns a boolean for an existing table. Any other answer (a missing row, an odd fake) falls back to **today's** statement. The worst outcome of that is today's loud permission error, never a silent blank. This also means a consumer unit test that hands the real reads a generic fake connection keeps getting today's rows (no consumer test does this today; §5.2).
- **No caching anywhere** — no module variable, no WeakMap keyed by the client. Pinned by a test (§6, T6).
- **Pool caveat (documented in the JSDoc):** if a caller passes a `Pool`, the probe and the SELECT may run on two different pooled connections. That is harmless when every pool connection logs in as the same role, which is how every consumer's pool is set up (CRM, RMS, MV, Org Admin pass their full-access pool; PH and DC pass a single role-switched client — CR-ORGADMIN-014 §1a). A caller that uses session-level `SET ROLE` on pooled connections must pass one client. No consumer does today.
- **Cost:** one tiny catalog-only round trip per call. No table access.

### 2.2 The two statement families

```ts
const SELECT = /* unchanged, :33-35 */;
const SELECT_NO_EMAIL =
  "select id::text as id, full_name, home_legal_entity_id::text as legal_entity_id, " +
  "status, null::text as email, auth_user_id::text as auth_user_id from org.person";
```

A private helper `personSelect(db)` returns `SELECT` or `SELECT_NO_EMAIL` after the probe. Each `find*` builds `${await personSelect(db)} where …` exactly as today. `toPerson` already maps `email` with `?? null`, so it stays unchanged. **`CentralPerson` is unchanged.**

### 2.3 Per-function behaviour

| Function | Short-circuit kept (no DB call) | Visible role (today's roles) | Narrowed role |
|---|---|---|---|
| `findPersonById` | malformed uuid → `null` **before** the probe | probe + today's statement, same result | `email: null`, everything else the same |
| `findPersonsByIds` | no valid ids → empty Map, no probe | same | `email: null` on every value |
| `findPersonByAuthId` / `findPersonsByAuthIds` | as today | same | `email: null` |
| `findPersonByLogin` | — | same | email-free SELECT, **but** `where login = $1` names `login`, which CR-ORGADMIN-014 also withholds, so it still fails with Postgres `42501` (loud, same as without this change). It has **no caller** in any consumer (org-admin E10-M02 record; greps §Rule sites). Left as is; recorded in technical debt, not widened into scope. |
| `findPersonByEmail` | — | same | **throws `PersonEmailNotVisibleError`** (no SELECT is issued) |
| `findActivePersonByEmail` | — | same | throws the same error (delegation, no code change in it) |
| `listPersons` | query < 2 chars → `[]`, no probe | probe + today's statement (name **or** email) | name-only statement, `email: null`; never throws |
| `pagePersonsByIds` | — | unchanged, no probe | unchanged |

### 2.4 The narrowed `listPersons` statement

```sql
select id::text as id, full_name, status, null::text as email
  from org.person
 where status = 'active'
   and lower(full_name) like $1 escape '\'
   and ($2::uuid[] is null or id <> all($2::uuid[]))
 order by full_name asc, id asc
 limit $3
```

Same `$1/$2/$3` as today, same order, same cap, same active-only and exclusion rules. Only the email arm of the search and the email column go. The visible-role statement is today's text, character for character.

### 2.5 The new error (new export)

```ts
/** Thrown by the by-email reads when the current database role may not read
 *  org.person.email (a narrowed login, CR-ORGADMIN-014). Deliberately NOT a null: a null
 *  would read as "no such person" and deny a sign-in for the wrong reason. Resolve by id
 *  or auth user id instead, or read on a role holding the email column privilege. */
export class PersonEmailNotVisibleError extends Error {
  constructor() {
    super("org.person.email is not readable by the current database role (narrowed login)");
    this.name = "PersonEmailNotVisibleError";
  }
}
```

It follows the existing named-error pattern (`UnknownAppError`, `ForbiddenScopeError`). The message carries **no** email value (never echo the looked-up address).

## 3. Permission shape

- **No permission is added, changed or elevated.** The package runs on the caller's connection, as today. The probe only *asks* what the caller's role may see. It never grants and never `SET ROLE`s.
- The change **follows** the privilege boundary CR-ORGADMIN-014 draws. It does not decide it. Who may see email is Org Admin's migration (S1 below). This package just stops tripping over it.
- **No `org.*` schema change and no SQL migration.** This repo describes the contract. The narrowing migration is owner-applied in CR-ORGADMIN-014.

## 4. Files expected to touch

| File | Change |
|---|---|
| `src/identity/person-read.ts` | **add** `EMAIL_VISIBLE_SQL`, `emailVisible`, `SELECT_NO_EMAIL`, `personSelect`, `PersonEmailNotVisibleError`; the six `find*` bodies call `personSelect(db)` instead of the bare `SELECT`; `findPersonByEmail` throws on a narrowed role; `listPersons` picks between today's text and the name-only text. Header and `listPersons` JSDoc updated to state the narrowed behaviour. `pagePersonsByIds`, `escapeLike`, `UUID_RE`, constants and every type are untouched. |
| `src/index.ts` | **add** `PersonEmailNotVisibleError` to the person-read re-export block. Nothing else; `ORG_CONTRACT_VERSION` untouched. |
| `package.json` | `version` 0.10.0 → **0.11.0**. No `exports` change. |
| `README.md` | "What it carries" bullet amended, plus a new section **"Narrowed logins and email (v0.11.0) — behaviour change"**: the release notes (what changes on a narrowed role, the new error, the extra probe, that nothing changes on today's roles, the deploy order with CR-ORGADMIN-014, and the pool caveat). |
| `tests/unit/list-persons.test.ts` | **mechanical edit**: the recording fake now sees a probe before each data statement, so the assertions read the data statement (filtered by text) instead of `calls[0..2]`. **Every asserted value is unchanged.** Test 1 ("no DB call for a short query") is unchanged and still passes, because the short-circuit precedes the probe. |
| `tests/unit/person-read-email-visibility.test.ts` | **new** (fake `Queryable`, §6) |
| `tests/integration/person-read-narrowed.test.ts` | **new** (real Postgres + narrowed role, §6) |

**Not touched:** `page-persons-sql.ts`, `access-status.ts` (it calls `findPersonsByIds` and gets the probe for free; its outputs don't use email), `tests/integration/setup.ts` (the narrowed role is created inside the new test file), every other test, CI.

## 5. Proving the additive claim

### 5.1 The build runs
`pnpm format:check`, `pnpm typecheck`, `pnpm test:unit`, `pnpm test:integration` against a throwaway Postgres (ENV-DEV-002). The full existing suite must pass, with the one mechanical unit-test edit above. `tests/integration/list-persons.test.ts` and `contract-reads.test.ts` must pass **unedited**: they run as the superuser, so they exercise the visible path and prove today's results are unchanged. Results go into `runs/change-05/output/test-results.md` as run, with counts.

### 5.2 Existing callers checked at planning (re-run at build), and why each is unaffected

The argument: on every role that exists in production **today** (all of them still hold table-level SELECT on `org.person` until CR-ORGADMIN-014 applies), the probe returns `true`, and each read then runs **today's exact statement**, so every result is byte-identical. The differences are (a) one extra catalog round trip and (b) one new named export. The narrowed behaviour only becomes reachable once the migration that this release must precede is applied.

| Consumer | Calls (found by search) | Role at call time | Unaffected because |
|---|---|---|---|
| **DC** | `src/lib/auth/central-identity.ts:45,77` `findPersonByEmail`; `app/api/auth/email/route.ts:119` `findPersonByEmail`; `app/api/user/directory/route.ts:38` `listPersons`; `share-candidates-repository.ts:124` `findPersonById`; integration `tests/integration/central-user-grant-switch.test.ts:182,191` `listPersons` (real PG, admin) | mixed; `authenticated` for share-candidates (CR-014 §1a) | full table grant today → probe true → identical. Pinned at an older sha anyway until XSYS-DC-014 re-pins. After narrowing, any by-email call on an `authenticated` path throws the named error, which is **exactly what XSYS-DC-014 has to classify first** (seam S3). |
| **Packhouse** | `src/server/people/reads.ts:102` `listPersons`; ~40 `findPersonById/sByIds/ByAuthId` sites; `pagePersonsByIds`; unit tests `vi.mock` the module (`documents-day-sheets.test.ts:16`, `help-switches.test.ts:10`, `packout-layout.test.ts:11`); contract test `tests/contract/org-contract-page-persons.test.ts` | `authenticated` (SET LOCAL ROLE per unit of work) | today: full grant → identical. Mocks replace the module, so they are untouched. The contract test covers `pagePersonsByIds`, which is unchanged. **No by-email call in PH `src`**, so the new error cannot reach it. Its `42501` catalogue (`src/server/errors/catalogue.ts:195`) is generic and keyed on no person-read. |
| **CRM** | `lib/auth/central-identity.ts:62`, `lib/packhouse/actor.ts:22` `findPersonByEmail`; `app/api/sales-manager-dc/route.ts:46`, `app/api/user/directory/route.ts:34` `listPersons`; integration `crm-directory-pick.test.ts:121,129` (real PG); unit `unlinked-creator-name.test.ts:29` (`vi.mock`) | full-access login (no SET ROLE) | probe always true, now and after CR-014 → identical forever |
| **RMS** | `src/lib/auth/actor.ts:86`, `auth/actions.ts:78`, `admin/repository.ts:115` `findPersonByEmail`; `admin/actions.ts:81` `findActivePersonByEmail` (all on `getPool()`); unit tests `vi.mock` (`tests/unit/auth/actor.test.ts:28`, `admin/actions.test.ts:24`) | full-access pool | probe true → identical; a Pool is safe (one login role, §2.1); mocks untouched |
| **Org Admin** | `src/lib/auth/console-principal.ts:53` `findActivePersonByEmail`; integration `tests/integration/identity-auth.test.ts:74-83` (incl. `findPersonByLogin`, real PG) | full-access login | identical |
| **Manga Verde** | ~25 `findPersonById` (CR-014 §1a) | full-access login | identical |
| **Inside the package** | `access-status.ts` → `findPersonsByIds` | caller's | identical rows; email not used in its output |

- **No consumer unit test drives the real reads with a generic fake connection.** Every consumer unit test either `vi.mock`s the module or uses a real Postgres. Even if one did, the fail-safe probe (§2.1) would keep it on today's path.
- **Defaults:** none changed. **Export surface:** one name added (`PersonEmailNotVisibleError`); nothing removed, renamed or re-typed. `CentralPerson` and `PersonSummary` are unchanged.
- **Behaviour change, named honestly:** on a role **without** the email privilege, the by-email reads used to fail with Postgres `42501` and now throw `PersonEmailNotVisibleError`. The other reads used to fail and now succeed with `email: null`. No such role reads `org.person` in production today, so no running caller observes it. The README release notes name it.

### 5.3 Pins and the release tag
- **No consumer pin is bumped** (lane rule). PH moves in XSYS-PH-005, DC in XSYS-DC-014, each against the **merged main sha**.
- **Tag `v0.11.0` goes on the merged main commit after merge**, never a branch sha (KI-M001E19-002). The build session does not tag or push. `runs/change-05/evidence/developer-handover.md` names the post-merge step.

## 6. Tests (QA and Test, planned, nothing run)

**Integration**, in `tests/integration/person-read-narrowed.test.ts` (skipped without `TEST_DATABASE_URL`, like its siblings). Setup per test: `resetOrgSchema`, seed people, then (idempotently, because roles are cluster-wide and survive the schema drop) create role `org_contract_narrowed` NOLOGIN if missing, then `grant usage on schema org` and `grant select (id, full_name, status, auth_user_id, home_legal_entity_id) on org.person` to it. That is the exact CR-ORGADMIN-014 column set. Grants vanish with the dropped schema, so they are re-applied after every reset. Each narrowed call runs inside `begin; set local role org_contract_narrowed; …; rollback`, the way PH and DC run.

| # | Proves | Test |
|---|---|---|
| T0 | the harness itself is narrowed | inside the narrowed tx, `select email from org.person` rejects with code `42501` (savepoint-wrapped), and `select id, full_name from org.person` succeeds |
| T1 | req 1, visible path | as the superuser: `findPersonById/sByIds/ByAuthId/sByAuthIds` return the seeded email |
| T2 | req 1, narrowed path | inside the narrowed tx: the same four return the same person with `email: null` and every other field equal to T1's |
| T3 | req 2 | narrowed: `findPersonByEmail` and `findActivePersonByEmail` reject with `PersonEmailNotVisibleError` (instanceof + name), for an existing **and** a non-existent email, so it can never be read as "no such person". Visible: they return the person or `null` as today. The tx stays usable afterwards (a follow-up `select 1` succeeds), proving no failed statement aborted it. |
| T4 | req 3 | narrowed: `listPersons({query: <name part>})` returns the match with `email: null`. A query that matches **only an email** (e.g. the domain) returns `[]`, not an error. Exclusion and cap still hold. Visible: the email-only query still matches (today's rule). |
| T5 | req 4 | narrowed: `pagePersonsByIds` works unchanged |
| T6 | no caching across transactions | on **one** client: narrowed tx → `email: null`; next tx as the superuser → email present; then narrowed again → `null` |
| T7 | inherited privilege counts | a second role `org_contract_member` with no direct grant, made a member of a role that holds table-level SELECT: probe says visible and email is returned. This mirrors `authenticated` ∈ `estate_consumer` today. |
| T8 | `findPersonByLogin` documented edge | narrowed: rejects with `42501` (pins the recorded, unchanged behaviour so a future change to it is deliberate) |

**Unit**, in `tests/unit/person-read-email-visibility.test.ts` (scripted fake `Queryable` that answers the probe with `true`/`false`/no row):
- probe `false` → the by-id read's SELECT text contains `null::text as email` and does not contain `, email,`; probe `true` → the text equals today's `SELECT`.
- probe `false` → `findPersonByEmail` throws `PersonEmailNotVisibleError` after **exactly one** call (the probe), so no SELECT is issued.
- probe answers with no row → treated as visible (fail-safe-to-today).
- the probe is issued on **every** call: two calls make two probes.
- short-circuits issue **zero** calls: malformed uuid, empty id list, `listPersons` query < 2 chars.
- `listPersons` narrowed text has no `email` in its `where` clause, and its values array is identical to the visible path's.

## 7. Cross-app intersection map (MANDATORY)

| Seam | Writer (owner) | Reader(s) | This change's role | Note |
|---|---|---|---|---|
| **S1 · who may read `org.person.email`** (the column grant) | **Org Admin**, CR-ORGADMIN-014 migration (owner-applied) | Postgres enforces it; this package **probes** it | Reads the privilege only; never sets it | The release must be live, and PH and DC pinned to it, **before** S1 changes (CR-014 §2d) |
| **S2 · the person-read contract** (`find*`, `listPersons`, the new error) | **org-contract** (this change) | DC, PH, CRM, RMS, Org Admin, MV | Owns it | Additive: same shapes; one new error export |
| **S3 · by-email sign-in / lookup on a narrowed login** | org-contract throws the named error | DC (`central-identity.ts`, `auth/email/route.ts`) must classify its roles in **XSYS-DC-014** before S1 | Defines the loud failure | PH has no by-email call. CRM, RMS, Org Admin and MV are full-access, so it never fires for them |
| **S4 · the "add a person" picker contents** | org-contract (search rule) | PH picker (`people/reads.ts:100-104`, names only per owner ruling, screen in **XSYS-PH-005**); DC, CRM, RMS, Org Admin pickers unchanged (full-access) | Supplies name-only results on a narrowed role | Any screen change is gated in PH's own CR |
| **S5 · the package release** (merged sha + tag `v0.11.0`) | **org-contract** publishes | PH (XSYS-PH-005) and DC (XSYS-DC-014) re-pin; the others may adopt at will | Owns it | Tag the **merged** sha only (KI-M001E19-002) |

No other seam: nothing is written anywhere, no `org.*` object changes, no design-kit change. **Cross-system change register:** none exists in this repo (glob), so nothing is recorded here. XSYS-CONTRACT-002 is registered by CR-ORGADMIN-014 (its plan :123), and this change is that row's execution.

## Rule sites

**Rule:** *what a person read may return, and how it may search, for the database role that asks.*
- **Today:** every person read always asks for and returns email. The picker always matches name **or** email. On a role without the email privilege, every one of them fails with a permission error.
- **After:** on a role **with** the privilege, nothing changes. On a role **without** it, the reads return `email: null`, the picker matches **name only**, and the by-email reads throw `PersonEmailNotVisibleError`. `pagePersonsByIds` is unchanged (never reads email).

| Site | Action | Reason |
|---|---|---|
| `src/identity/person-read.ts:33-35` (`SELECT` naming `email`) | **change** (kept verbatim + an email-free sibling chosen by probe) | the core of the rule |
| `person-read.ts:49-54` `findPersonById`, `:59-72` `findPersonsByIds`, `:107-115` `findPersonByAuthId`, `:120-133` `findPersonsByAuthIds` | **change** | use the probed SELECT |
| `person-read.ts:75-82` `findPersonByEmail` (`where email = $1`) | **change** | throws on a narrowed role |
| `person-read.ts:96-102` `findActivePersonByEmail` | **leave** (code) | inherits the throw by delegation; JSDoc notes it |
| `person-read.ts:85-92` `findPersonByLogin` (`where login = $1`) | **change** (probed SELECT) / behaviour on a narrowed role **left** | `login` is also withheld by CR-014, so it still fails loudly; no caller anywhere; debt recorded |
| `person-read.ts:148-156` `PersonSummary` doc ("name + email + status"), `:159-163` `ListPersonsOptions.query` doc ("name OR email"), `:180-183` `listPersons` doc | **change** (docs) | they state the old search rule unconditionally |
| `person-read.ts:198-207` `listPersons` SQL (`lower(email) like $1`) | **change** | name-only on a narrowed role |
| `src/identity/page-persons-sql.ts` | **leave** | email-free already (req 4) |
| `src/identity/access-status.ts` (calls `findPersonsByIds`) | **change** (build addendum A2) | the plan said "gets the probe for free", but `tests/integration/access-status.test.ts:217` pins the batch read at exactly TWO queries; a probe makes three. Switched to the email-free reads `findPersonByIdNoEmail` / `findPersonsByIdsNoEmail` (no probe). Its output never used email, so results are unchanged |
| `src/identity/credential-repo.ts` (reads `org.person` status/join, names no email) | **leave** | build re-grep confirmed: no `email` in its SQL |
| `src/auth/station-attribution.ts:43` `p.email as email` (`resolveOpenStationSession`) | **change** (build addendum A1) | the plan said "name/status only"; this file DOES name `email`. Applied the approved rule: probe, then `p.email` or `null::text as email` on a narrowed role. Same statement text on a visible role |
| `src/contract/resolver.ts:68` `findPersonByEmail` (`resolveIdentity` by email) | **leave** (code) | missed by the plan. Inherits the named throw by delegation, so a narrowed by-email identity lookup fails loudly (S3). The frozen result shape is unchanged |
| `src/auth/station-pin.ts:177` `findPersonById` (PIN flow) | **leave** (code) | missed by the plan. Goes through the probed `findPersonById`; it never reads `email`, so its output is unchanged |
| `src/identity/email-visibility.ts` (new, internal) | **add** | build addendum A3: the probe and `PersonEmailNotVisibleError` live here, so `station-attribution` can use the probe without exporting a new name from the `./person-read` subpath |
| `tests/unit/list-persons.test.ts:43-63` (`calls[0..2]` indices) | **change** (mechanical) | pins call position, not behaviour; values unchanged |
| `tests/integration/list-persons.test.ts:34,39-45` (email returned / searched) | **leave** | superuser = visible path; must still pass unedited, which proves today's rule is unchanged |
| `tests/integration/contract-reads.test.ts` (email reads) | **leave** | same reason |
| `README.md:8-12` ("What it carries") | **change** | release notes |
| Consumer sites (DC, PH, CRM, RMS, Org Admin, listed in §5.2) | **leave** (not this repo) | PH picker → XSYS-PH-005; DC by-email classification → XSYS-DC-014; others are full-access |

**Build addendum (2026-12-01, build session).** Premise check at build: `main` was still `9f7ce64` (= `origin/main`); every plan line citation in §0–§4 matched. Three sites the plan got wrong or missed, all handled under the approved rule, none needing an owner decision: **A1** station-attribution names `email` (row above); **A2** access-status is pinned to two queries by an existing test (row above); **A3** the probe sits in a new internal module `src/identity/email-visibility.ts`, and two email-free reads are added to the `./person-read` subpath (`findPersonByIdNoEmail`, `findPersonsByIdsNoEmail`). The package's public export surface gains the named error plus those two subpath names only. Test counts at build: unit 104 (90 existing, one mechanical edit to `list-persons.test.ts`, 14 new), integration 79 (66 existing unedited, 13 new in `person-read-narrowed.test.ts`).

**Search terms used:** this repo `src/` + `tests/`: `email|has_column_privilege|PersonEmailNotVisible|42501|from org\.person|SELECT\b`. Per consumer repo (searched under `src/`, `app/`, `lib/` and `tests/` separately, because a recursive grep at `projects/` or at a repo root times out or is ignore-filtered): `findPersonByEmail|findActivePersonByEmail|listPersons|findPersonByLogin`, `org-contract/person-read|org-contract["']` (in tests), and `42501|insufficient_privilege`. The DC/PH/CRM root-level searches timed out, so the build must re-run them per sub-folder.

## 8. Is this an epic? No.

One file's read logic, one new error, a version bump and tests: about 4 source files and ~90 changed lines, no database change, no screen, no new permission. No five milestones can be named. `epicRecommended: false`. It is **additive**: identical results on every existing role, nothing removed or re-typed, so it is not a coordinated migration. The coordination (deploy order) is owned by CR-ORGADMIN-014.

## 9. Steps (build session)

1. In `person-read.ts`: add the probe, the email-free SELECT, the narrowed `listPersons` text and the error, and rewire the six `find*` reads. Barrel export. Mechanical edit to `tests/unit/list-persons.test.ts`; new unit and integration tests (T0–T8). Run the full suite and iterate to green.
2. Bump to 0.11.0; write the README release notes; re-run format, typecheck, unit and integration. Write `runs/change-05/` (evidence, test results as run, the §5.2 caller audit re-run, `technical-debt.md` carrying `ORG_CONTRACT_VERSION` and the `findPersonByLogin`-on-narrowed-role note), plus the decision-log row. Hand the PR to the conductor. **Do not merge, tag or bump any pin.**

## 10. Open questions / chosen here, flagged for review

- **Owner (in brief):** confirm that `v0.11.0` is tagged on the merged commit after merge.
- **Chosen here:**
  - The probe is fail-safe-to-today: only an explicit `false` narrows (§2.1).
  - `findPersonByEmail` throws **before** any SELECT on a narrowed role (no wasted read, no aborted transaction).
  - `findPersonByLogin` keeps failing loudly on a narrowed role, because `login` is withheld too. It has no callers, so it is recorded as debt rather than adding a second named error.
  - The narrowed role for the tests mirrors CR-ORGADMIN-014's exact column set, so the tests prove the real target.
  - The error message never echoes the email.
- **Pool caveat:** documented, not engineered around. Every consumer's actual usage is safe (§2.1).
- **Debt → `runs/change-05/technical-debt.md`:** `ORG_CONTRACT_VERSION` still `"0.4.2"`; `findPersonByLogin` on a narrowed role.
