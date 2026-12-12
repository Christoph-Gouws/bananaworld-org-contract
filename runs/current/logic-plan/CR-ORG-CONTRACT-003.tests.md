# CR-ORG-CONTRACT-003 — independent acceptance tests (notes)

Written from the approved plan (`CR-ORG-CONTRACT-003.md`) before any code exists. The plan has no
numbered acceptance criteria, so I numbered the promises it makes:

| AC | What the plan promises (in plain words) | Plan source |
|----|------------------------------------------|-------------|
| AC-1 | One shared helper `validUuids` (in `src/identity/person-shared.ts`) holds the rule: keep well-formed person ids, drop exact repeats, keep first-seen order, empty in gives empty out. `UUID_RE` text and flags unchanged. | §2.1, §2.6, Rule sites |
| AC-2 | Every people LIST read uses that rule and behaves as today: `findPersonsByIds`, `findPersonsByIdsNoEmail`, `findPersonsByAuthIds`, `pagePersonsByIds`, and the `listPersons` exclude list (null when nothing survives). No valid id → no database call. | §2.2, §2.3, Rule sites |
| AC-3 | The twin reads (`findPersonById`/`findPersonByIdNoEmail`, `findPersonsByIds`/`findPersonsByIdsNoEmail`) are merged privately but keep byte-identical SQL text, parameters, statement count (probe + read vs read only) and results; a malformed single id is null with ZERO calls. | §2.2, §4 |
| AC-4 | `resolveOpenStationSession` uses the shared `UUID_RE` instead of its own copy; which session ids it accepts does not move; a malformed id is null with zero queries. | §2.4, §2.6 |
| AC-5 | No export-surface change: every name/subpath exported before is still exported; `validUuids`, `UUID_RE` and the private merged helpers are not importable; `person-shared` is not a subpath. | §2.1, §4, lane rule |
| AC-6 | `package.json` version moves forward (0.11.0 → 0.11.1); `ORG_CONTRACT_VERSION` stays `"0.4.2"` (debt C is out of scope). | §2.5 |

## Test → criterion

All files are unit tests under `tests/unit/` (run by `pnpm test:unit` in CI, no switch, no database).

| File | Test | Proves |
|------|------|--------|
| `cr-org-contract-003-valid-uuids.test.ts` | AC-1 drops malformed ids: empty, wrong length, braces, spaces, newline, non-hex | AC-1 |
| 〃 | AC-1 removes exact duplicates and keeps first-seen order | AC-1 |
| 〃 | AC-1 accepts any letter case and, as today, keeps case variants as separate ids | AC-1 (behaviour preserved: case-sensitive Set) |
| 〃 | AC-1 empty in gives empty out, and the caller's list is never changed | AC-1 |
| 〃 | AC-1 the shared UUID_RE keeps exactly today's pattern and flags | AC-1 / AC-4 |
| 〃 | AC-1 property: equals the rule (valid, deduped, first-seen order) on random lists | AC-1 — PROPERTY, 250 seeded cases vs an independently written oracle; idempotent |
| 〃 | AC-2 property: every people list read sends exactly validUuids(ids), or nothing | AC-2 — PROPERTY over all five list sites |
| 〃 | AC-3 property: each merged by-id read still equals its email-free twin | AC-3 — PROPERTY: same rows, same statement, probe count, single and batch |
| 〃 | AC-4 property: a session id is looked up only when it is a well-formed uuid | AC-4 — PROPERTY |
| `cr-org-contract-003-person-reads.test.ts` | AC-3 findPersonById, email readable: the probe, then today's statement by id | AC-3 |
| 〃 | AC-3 findPersonById, narrowed login: the probe, then the email-free statement | AC-3 |
| 〃 | AC-3 findPersonByIdNoEmail: one email-free statement and no probe, on any role | AC-3 |
| 〃 | AC-3 an id with no central record is a clean null on both by-id reads | AC-3 |
| 〃 | AC-3 the id is sent exactly as given, in any letter case | AC-3 |
| 〃 | AC-3 a malformed id is a clean null with ZERO database calls (no probe either) | AC-3 (incl. the "leave" site `findPersonByAuthId`) |
| 〃 | AC-3 findPersonsByIds, email readable: probe + one statement with the clean id list | AC-2 / AC-3 |
| 〃 | AC-3 findPersonsByIds, narrowed login: probe + the email-free statement | AC-3 |
| 〃 | AC-3 findPersonsByIdsNoEmail: one email-free statement, no probe, same id list | AC-2 / AC-3 (access-status two-query contract) |
| 〃 | AC-2 a list with no valid id gives an empty Map and makes ZERO calls | AC-2 (empty short-circuit stays before the probe) |
| 〃 | AC-3 ids with no central record are simply absent from the Map | AC-3 |
| 〃 | AC-2 findPersonsByAuthIds: probe + one statement by login id, keyed by login id | AC-2 |
| 〃 | AC-2 findPersonsByAuthIds leaves out a person who has no login | AC-2 (own body kept) |
| 〃 | AC-2 listPersons excludes only the valid, de-duplicated ids, or null when none | AC-2 |
| 〃 | AC-2 pagePersonsByIds sends only the valid, de-duplicated ids; none valid, no call | AC-2 |
| 〃 | AC-4 a malformed session id is null with ZERO calls, even with no tables configured | AC-4 (check still runs before table resolution) |
| 〃 | AC-4 a well-formed id in any letter case is looked up: probe, then one read by it | AC-4 |
| `cr-org-contract-003-surface.test.ts` | AC-5 the package root still exports every name it exported before | AC-5 |
| 〃 | AC-5 ./person-read still exports every read, the two twin pairs as separate names | AC-5 |
| 〃 | AC-5 ./station-attribution still exports resolveOpenStationSession | AC-5 |
| 〃 | AC-5 no internal helper is importable from the root, ./person-read or ./station-attribution | AC-5 |
| 〃 | AC-5 package.json keeps every subpath and never exposes the internal person-shared file | AC-5 |
| 〃 | AC-6 the package version moves forward past 0.11.0 (a patch release for the tidy-up) | AC-6 |
| 〃 | AC-6 the exported ORG_CONTRACT_VERSION is not touched by this clean-up | AC-6 |

Property tests use a seeded Park-Miller loop (the repo has no property library). The seed is random
per run unless `CR003_SEED` is set; every failing assertion message carries `seed=… case=…` and the
input, so a failure can be replayed exactly.

## Design notes for the builder and reviewer

- The surface checks are "still contains" (superset), not exact lists, so a later ADDITIVE change
  does not have to edit these locked files. The only exact pin is `ORG_CONTRACT_VERSION === "0.4.2"`;
  the future change that pays off debt C is the one that revises that single assertion.
- The version check is "at least 0.11.1", so later releases keep passing.
- The expected SQL texts are copied byte-for-byte from today's `person-read.ts` and
  `email-visibility.ts`; any drift in statement text fails AC-3.

## What I could not test, and why

- **The four "leave" sites (credential status, station directory, master overlay, issue/revoke
  writes) and owner decision (b):** the plan deliberately does not change them. Their current
  behaviour is already pinned by the existing suite; I added nothing that would push them either way.
- **That the duplicate regex in `station-attribution.ts` is actually gone / imported from
  `person-shared`:** that is source structure, not behaviour. I test the observable effect (identical
  accepted id set, zero-query refusal) — a reviewer confirms the import by reading the diff.
- **"About 40 lines removed", "no file grows past its limit":** size/structure claims; reviewer check.
- **README release-note line:** documentation; reviewer check.
- **Design-ratchet baseline step:** n/a — the plan records this app has no ratchet.
- **Byte-identical behaviour in the four consumer apps:** consumers are not on this machine; the
  plan's proof is structural (unchanged exports + unchanged SQL/params/counts), which AC-3/AC-5 lock.
- **Integration against a real Postgres:** the change touches no SQL text, so the existing
  integration suite (`person-read-narrowed`, `page-persons`, `list-persons`, `access-status`,
  `contract-reads`) is the real-database proof, run unchanged by CI with `TEST_DATABASE_URL`.
