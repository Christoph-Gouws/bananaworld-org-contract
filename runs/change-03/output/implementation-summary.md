# Implementation summary — CR-ORG-CONTRACT-003 (change-03)

Built on `change/cr-org-contract-003` from `origin/main` (e80328f, CR-ORG-CONTRACT-005 merged, tag `v0.11.0` present in this clone). Package 0.11.0 → **0.11.1**. Internal clean-up, additive, no SQL, no `org.*` change.

**Plan premise check:** still as described. I spot-checked every cited line (`person-shared.ts:7`; `person-read.ts:77, 90, 142, 157, 182, 193, 251, 264`; `person-picker.ts:87`; `station-attribution.ts:19, 41`) and all matched. I re-ran the plan's search terms (`UUID_RE|isUuid|uuid`, `new Set(`, `.test(`, and the `tests/` malformed-id terms). The only copies found are the ones on the plan's Rule sites list, so no site was missed and the list is unchanged. Nothing moved since the plan was written.

**Built:**
- `src/identity/person-shared.ts` — `validUuids(ids)` beside `UUID_RE`.
- `src/identity/person-read.ts` — four list copies use `validUuids`; the by-id twins merge into private `readPersonById` / `readPersonsByIds`; public names, signatures, doc comments and SQL text unchanged.
- `src/identity/person-picker.ts` — the exclude list uses `validUuids`.
- `src/auth/station-attribution.ts` — the private `UUID_RE` copy is replaced by the shared import.
- `tests/unit/person-shared.test.ts` — new, pins `validUuids` directly (5 tests).
- `package.json` (0.11.1), `README.md` (one 0.11.1 note).

**Not done, by design:** `ORG_CONTRACT_VERSION` (still `"0.4.2"`); any consumer pin; the tag (0.11.1 gets no tag from a session); any screen; any `org.*` change or migration; the four non-conforming lookups (owner decision (b), left as the approved plan says); the `listPersons` NaN limit (candidate B).

**Choices I made (not owner decisions):** the thunk shape of `readPersonById` / `readPersonsByIds` (the plan left the exact signature open); the new unit test file name `person-shared.test.ts` (the plan's name); the README wording (the plan's line).

**Gates run:** format:check, typecheck, unit (142/142), integration (79/79, throwaway postgres:16), ad hoc noUnused typecheck. The repo has no `lint` script; its lint gate is `format:check`, which was run. There is no `audit:deps` script, so no dependency audit was run. The design ratchet does not exist in this repo (n/a).
