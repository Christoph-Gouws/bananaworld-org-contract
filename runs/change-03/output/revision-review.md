# Revision review (Stage 05) — CR-ORG-CONTRACT-003 (change-03)

**Reviewed:** the seven files in changed-files.md (`src/identity/person-shared.ts`, `src/identity/person-read.ts`, `src/identity/person-picker.ts`, `src/auth/station-attribution.ts`, `tests/unit/person-shared.test.ts`, `package.json`, `README.md`). Quality sensors ran on the code and test files; `package.json` and `README.md` are not code and were not measured.

**Simplified (done):**
- The id-list rule, hand-written in five places (four in `person-read.ts`, one in `person-picker.ts`), is now `validUuids` in `person-shared.ts`.
- The duplicate `UUID_RE` constant in `station-attribution.ts` is deleted; the shared one is imported.
- The by-id twin pairs (`findPersonById` / `findPersonByIdNoEmail`, `findPersonsByIds` / `findPersonsByIdsNoEmail`) now delegate to two private helpers, `readPersonById` and `readPersonsByIds`, which take the SELECT as a thunk. The probe runs only after the zero-query short-circuit, as before.

**Considered and rejected:**
- Aligning the `listPersons` limit clamp with `pagePersonsByIds` (a `NaN` limit throws `22P02` today, and maps to 1 in the paged read). Changes a throw into a result, so it is a behaviour change; it stays as recorded debt (technical-debt.md item 2).
- Aligning the four lookups that do not skip malformed ids (credential status, estate station directory, master overlay). Owner decision (b) in the approved plan: left alone, because the change must be byte-identical for every caller.
- Folding `findPersonByAuthId` and `findPersonsByAuthIds` into the thunk helpers. They key on `auth_user_id` and the batch Map is keyed by `authUserId`, so the helpers would be a worse fit. Only the list line changed.
- Moving the email probe out of `readPersonById`. That would change the statement count, which the locked tests pin.
- Changing `ORG_CONTRACT_VERSION` from `"0.4.2"`. Not additive; carried as debt item 1.

**Dead code and naming:** `tsc --noUnusedLocals --noUnusedParameters` is clean. No single-letter or misleading name added.

**Design ratchet:** n/a — this repo has no `scripts/quality/design-ratchet.mjs`; CI runs format, typecheck, unit and integration only.
