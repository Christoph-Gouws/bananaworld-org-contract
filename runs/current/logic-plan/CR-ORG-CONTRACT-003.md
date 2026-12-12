# CR-ORG-CONTRACT-003 — Monthly clean-up review (CLEANUP-ORG-CONTRACT-2026-11)

<!-- OWNER-BRIEF-START -->
**What this month's clean-up is.** The automatic scan found nothing in this package, so I searched it by hand. The top three tidy-ups I found:

1. **(Recommended)** The "ignore a garbled or repeated person number" rule is hand-written in six places across the people lookups. I'd write it once and have every lookup use it. I'd also merge two near-identical pairs of people lookups that were added last month. Nothing any app shows or does changes. It just means the next change to people lookups only has to be made in one place.
2. The people search box and the paged people list handle a garbled page size differently. The list quietly shows one person, but the search box fails. No app is known to send one.
3. The package reports an old version number, 0.4.2, when it is really 0.11.0. Fixing that changes something the apps can see, so all four apps would need to agree first.

**Please confirm 1, or pick another.**

**Something to decide.** Four other lookups deal with a garbled number differently: station lists, company/farm/truck/site names, and PIN status. Today one bad number makes the whole answer come back empty or "unavailable". Skipping the bad number is better, but it would change what apps see. I recommend leaving these four alone in this change and doing them separately if you want.

**Not included:** any change the apps can see, the database, or the version-number fix.

**Risks:** none for the apps. The existing checks prove nothing changed.
<!-- OWNER-BRIEF-END -->

---

## Technical plan

### 0. Orientation and scan results

- Read: root `CLAUDE.md`, `README.md`, `runs/current/SESSION_HANDOVER.md`, `runs/current/active-milestone.md`, `source-documents/active/DECISION_LOG_CHANGE_CONTROL.md`, every `runs/change-*/technical-debt.md`. There is no project `CONTEXT.md`, `ANCHORS.md` or `FOUNDATION_QUICKREF.md` in this workspace, and no `governance/CROSS_SYSTEM_CHANGE_REGISTER.md`.
- No epic or milestone is active. The last unit was CR-ORG-CONTRACT-005 (v0.11.0).
- **Design sensor:** it reported 0 duplicated helpers, 0 hotspots and 0 waivers. **This app has no design ratchet**: `scripts/quality/design-ratchet.mjs` does not exist and CI (`.github/workflows/ci.yml`) runs only format/typecheck/unit/integration. So the "lower the design baseline" step is **n/a** and is recorded as such. Creating a ratchet is out of scope for a clean-up.
- **Manual scan:** I searched `src/` for repeated regexes, `new Set(`, `.test(`, the limit clamps, LIKE escaping and the row mappers.

### 1. The candidates (confirmed against today's code)

| # | Candidate | Evidence | Behaviour differs? | Verdict |
|---|-----------|----------|--------------------|---------|
| A | The "valid, de-duplicated uuid list" rule is hand-written 5× (`[...new Set(x.filter((id) => UUID_RE.test(id)))]`). `UUID_RE` has a second, separate copy in `auth/station-attribution.ts:19`. Twin reads `findPersonsByIds`/`findPersonsByIdsNoEmail` and `findPersonById`/`findPersonByIdNoEmail` differ only in the SELECT constant (the twins came in with CR-ORG-CONTRACT-005). | `person-read.ts:90,157,193,251`, `person-picker.ts:87`, `station-attribution.ts:19` vs `person-shared.ts:7` (the regex text is byte-identical) | No. The copies agree. The *non*-copies (credential/directory/overlay) disagree; see Rule sites. | **Recommended.** It sits on the identity read path that the last two changes (004, 005) both touched and that the next narrowing follow-ups will touch again. |
| B | The limit clamp is duplicated between `listPersons` (`person-picker.ts:82-85`) and `pagePersonsByIds` (`person-read.ts:254-258`). | `listPersons({limit: NaN})`: `Math.max(NaN,1)` = NaN, and Postgres rejects `limit 'NaN'` with 22P02. `pagePersonsByIds` maps NaN → 1 (pinned by `tests/unit/page-persons.test.ts:44`). | **Yes**, but only for NaN input. | Not chosen. It's a live disagreement, but on garbage input only, and fixing it changes behaviour (a throw becomes a result). It belongs in its own change if the owner wants it. |
| C | `ORG_CONTRACT_VERSION` is `"0.4.2"` (`src/index.ts:28`) while `package.json` is 0.11.0. This has been carried as debt in changes 01/02/04/05. | — | Changes an exported value. | Not chosen. It isn't additive, so it needs a coordinated consumer check (as the existing debt notes say). |

### 2. The change (candidate A): behaviour-preserving, internal only

1. **`src/identity/person-shared.ts`**: add an internal helper
   `export function validUuids(ids: readonly string[]): string[] { return [...new Set(ids.filter((id) => UUID_RE.test(id)))]; }`
   This is the exact expression used today, so the order, case-sensitive Set dedupe and filtering stay identical. (Case-variant dedupe for `pagePersonsByIds` still happens in SQL via `distinct` on the `uuid` cast, which is unchanged.) The file is internal and not a subpath export (see its header), so the export surface is untouched.
2. **`src/identity/person-read.ts`**:
   - Replace the four inline copies (`:90`, `:157`, `:193`, `:251`) with `validUuids(...)`.
   - Collapse the twins into two private helpers. The public functions keep their exact names, signatures and doc comments:
     - `readPersonById(db, id, select: () => Promise<string> | string)`: UUID check **before** the select is resolved, so a malformed id still issues ZERO queries (pinned by `person-read-email-visibility.test.ts:127` "short-circuits issue ZERO calls"). `findPersonById` passes `() => personSelect(db)`; `findPersonByIdNoEmail` passes `() => SELECT_NO_EMAIL`.
     - `readPersonsByIds(db, ids, select)`: `validUuids`, then an empty short-circuit **before** the select/probe, then the same `where id = any($1::uuid[])` text, mapped through `toPerson` into the Map. `findPersonsByIds` and `findPersonsByIdsNoEmail` delegate to it.
   - SQL text stays byte-identical: same constants, same `${select} where …` interpolation. Statement count per call is unchanged (probe + read for the email-probing reads, one read for the NoEmail reads, which keeps access-status at its pinned two queries).
   - `findPersonByAuthId`/`findPersonsByAuthIds` keep their own bodies (they key on `auth_user_id`, and the batch Map key is `authUserId`). They only switch the batch line to `validUuids`.
3. **`src/identity/person-picker.ts:87`**: `const exclude = validUuids(opts.excludePersonIds ?? []);`. This is identical (the old code was `[...new Set((x ?? []).filter(UUID_RE.test))]`). The `exclude.length ? exclude : null` handling stays as it is.
4. **`src/auth/station-attribution.ts:19`**: delete the local `UUID_RE` and import it from `../identity/person-shared`. The module already imports from `../identity/email-visibility`, so this adds no new direction of dependency.
5. **`package.json`**: version `0.11.0` → `0.11.1` (patch, internal refactor). README gets one line under the release notes: "0.11.1 — internal tidy-up, no behaviour or export change; no consumer needs to re-pin." `ORG_CONTRACT_VERSION` is **not** touched (debt C carries forward).
6. Tests: add `tests/unit/person-shared.test.ts` to pin `validUuids` (malformed dropped, exact duplicates removed, first-seen order kept, empty in → empty out). Also add a unit case asserting that `resolveOpenStationSession(db, "not-a-uuid")` returns null with zero queries, if no existing test already pins it. Everything else is proven by the existing suite, unchanged.

Expected net effect: about 40 lines removed from `person-read.ts` and one duplicated regex gone. No file grows past its limit.

### 3. Data model + scoping, permissions

No change. No `org.*` table, column, view, grant or SQL migration. The probe-then-read permission behaviour from v0.11.0 is preserved exactly (step 2 keeps the probe after the short-circuit and before the read).

### 4. Proving the additive claim (to do at build time; nothing has been run yet)

- `pnpm format:check`, `pnpm typecheck`, `pnpm test:unit` (104 today), `pnpm test:integration` (79 today, throwaway Postgres only). All must pass with **no existing test edited**.
- **Existing callers checked and why they're unaffected:** the consumer repos (DC, CRM, RMS, org-admin, and Packhouse/Manga Verde) aren't on this machine. A grep of `teams/AI Dev Team 6/projects` outside this package found no caller source, so the proof is structural:
  - The root barrel `src/index.ts` and every `package.json` `exports` subpath are unchanged. No exported name, signature, default or constant changes. `person-shared.ts` isn't exported.
  - Every public function returns the same value and issues the same SQL text with the same parameters and the same statement count for every input, pinned by the unchanged suite. In particular: `person-read-email-visibility.test.ts` (statement text and probe count), `access-status.test.ts` (two-query contract, malformed id → null with no DB call), `page-persons.test.ts` T7 (dedupe and malformed handling), `list-persons.test.ts:63` (malformed exclude ids dropped, null when none survive), and `contract-reads.test.ts:58` (`resolveIdentity` malformed id → not_found).
  - So every caller in every consumer behaves byte-identically, whether or not it bumps its pin.
- No consumer pin is bumped. If a consumer wants 0.11.1 at all, it pins the **merged** main sha in its own change.

## Cross-app intersection map

**None crossed.** The change is confined to private implementation inside this package. No shared record is written, no handoff changes, and no exported shape changes.
- `org.person`: org-admin owns the write; this package and every consumer read. The read statements are unchanged.
- `org.station_session` / `resolveOpenStationSession`: the consumers' station flows write; RMS/DC attribution reads. Only the source of an identical regex constant changes.

There is no `governance/CROSS_SYSTEM_CHANGE_REGISTER.md` in this project, so there's nothing to record there.

## Rule sites

No business rule changes. The change consolidates the copies of one **contract input rule** and does not alter it. It's listed in full here because this is a clean-up of exactly that rule.

**Rule (today = after):** "A person id or list of ids passed to a read is filtered to well-formed UUIDs and de-duplicated. A malformed single id is a clean null with no database call, and malformed ids in a list are skipped silently."

| Site | Action | Reason |
|------|--------|--------|
| `src/identity/person-shared.ts:7` `UUID_RE` | **change** (add `validUuids` beside it) | The single home of the rule |
| `src/identity/person-read.ts:77` `findPersonById` single check | **change** (moves into `readPersonById`) | Twin collapse |
| `src/identity/person-read.ts:90` `findPersonsByIds` | **change** → `validUuids` via `readPersonsByIds` | Copy |
| `src/identity/person-read.ts:142` `findPersonByAuthId` single check | **leave** | It's already the shared `UUID_RE`, and a one-line single-id guard on a different key isn't the list rule |
| `src/identity/person-read.ts:157` `findPersonsByAuthIds` | **change** → `validUuids` | Copy |
| `src/identity/person-read.ts:182` `findPersonByIdNoEmail` | **change** (into `readPersonById`) | Twin collapse |
| `src/identity/person-read.ts:193` `findPersonsByIdsNoEmail` | **change** (into `readPersonsByIds`) | Copy / twin |
| `src/identity/person-read.ts:251` `pagePersonsByIds` | **change** → `validUuids` | Copy |
| `src/identity/person-read.ts:264` `focusId` check | **leave** | A single optional id that maps to null, not a list. It already uses the shared `UUID_RE` |
| `src/identity/person-picker.ts:87` exclude list | **change** → `validUuids` | Copy |
| `src/auth/station-attribution.ts:19` duplicate `UUID_RE` (`:41` use) | **change** (import the shared one) | Duplicate constant, byte-identical text |
| `src/identity/credential-repo.ts:169` `getCredentialStatuses` (dedupe only, **no** UUID filter; a malformed id makes Postgres throw 22P02) | **leave** — owner decision (b) | Disagrees with the rule. Aligning it changes the result for a malformed input (throw → entry `pinSet:false`). Reached via `getPersonAccessStatuses` only with already-validated ids |
| `src/identity/credential-repo.ts` `getCredentialStatus` (single id, ~`:145`, no check) | **leave** — owner decision (b) | Same as above |
| `src/stations/directory.ts:80` `findEstateStations` (dedupe only; a malformed id makes the whole lookup return `available:false`) | **leave** — owner decision (b) | Aligning it changes what consumers see for a malformed input |
| `src/masters/overlay.ts:67,88,112,130` per-kind reads + `:152-166` (no filter; a malformed id makes the whole batch degrade to an empty Map, so every row folds `unresolved`) | **leave** — owner decision (b) | Same |
| `src/masters/overlay.ts:215` key dedupe (nulls dropped) | **leave** | Null-link handling for the fold, not uuid validation |
| `src/identity/credential-repo.ts:205,258` issue/revoke writes by `personId` | **leave** | Writes on a caller-validated id. A wrong id should fail loudly |

**Which behaviour is right:** skip-the-malformed-id (the person-read convention) is the better rule. One stray id shouldn't blank a station list or a whole master overlay. It's left unchanged here because the lane rule requires byte-identical behaviour for every existing caller, and is put to the owner as decision (b).

**Search terms used:** `\[0-9a-f\]\{8\}|UUID_RE|isUuid|uuid` (case-insensitive), `new Set\(|\.test\(`, `malformed|not-a-uuid|UUID_RE` in `tests/`, `NaN|limit: 0|limit: -|Infinity` in `tests/`, `listPersons\(|getCredentialStatus(es)?\(|findEstateStations\(|readCentralMasterIdentities\(` across `teams/AI Dev Team 6/projects` (consumer search, no matches outside this package).

## Files expected to touch

`src/identity/person-shared.ts`, `src/identity/person-read.ts`, `src/identity/person-picker.ts`, `src/auth/station-attribution.ts`, `package.json` (version), `README.md` (one line), plus one new unit test file.

## Open questions / carried debt

- Owner decision (b): align the four non-conforming lookups in a separate change, or leave them.
- Candidate B (the `listPersons` NaN limit) and candidate C (`ORG_CONTRACT_VERSION` drift) carry forward into `runs/change-NN/technical-debt.md` at build.
- No design ratchet exists for this app, so the baseline step is n/a. Whether to add one is a framework question, outside this change.
