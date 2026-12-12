# Changed files — CR-ORG-CONTRACT-003 (change-03)

Against `origin/main` (e80328f). Stage 05 reviews only the code and test files below.

## Source and tests
| File | Change |
|---|---|
| `src/identity/person-shared.ts` | Adds internal `validUuids(ids)` beside `UUID_RE`: the one valid, de-duplicated, first-seen-order id-list rule. Not a subpath export. |
| `src/identity/person-read.ts` | The four inline copies of the id-list rule (`findPersonsByIds`, `findPersonsByAuthIds`, `findPersonsByIdsNoEmail`, `pagePersonsByIds`) now call `validUuids`. The by-id twin pairs merge into private `readPersonById` and `readPersonsByIds`, which take the SELECT as a thunk. Public names, signatures, doc comments, SQL text and statement counts are unchanged. |
| `src/identity/person-picker.ts` | `listPersons` exclude list uses `validUuids`. The now-unused `UUID_RE` import is removed. |
| `src/auth/station-attribution.ts` | The private `UUID_RE` copy is deleted; the shared one is imported from `../identity/person-shared`. |
| `tests/unit/person-shared.test.ts` | NEW. Pins `validUuids` on its own (5 tests). Not a locked file. |
| `package.json` | `version` 0.11.0 → 0.11.1. No `exports` change. |
| `README.md` | One 0.11.1 note (new section after the v0.11.0 release notes). |

## Paper trail (not code)
| File | Change |
|---|---|
| `runs/current/logic-plan/CR-ORG-CONTRACT-003.md`, `.estimate.json` | The owner-approved plan, committed with the change as CR-ORG-CONTRACT-001..005 plans were. |
| `runs/change-03/**`, `source-documents/active/DECISION_LOG_CHANGE_CONTROL.md`, `runs/current/SESSION_HANDOVER.md`, `runs/current/active-milestone.md` | Evidence, decision log and handover for this change. |

## Locked tests (not edited)
`tests/unit/cr-org-contract-003-person-reads.test.ts`, `tests/unit/cr-org-contract-003-surface.test.ts`, `tests/unit/cr-org-contract-003-valid-uuids.test.ts` were committed in `8b1c76e` and are byte-identical to that commit. Verified before push with `git diff 8b1c76e -- tests/unit/cr-org-contract-003-*`.

## Not changed
`src/index.ts` (`ORG_CONTRACT_VERSION` stays `"0.4.2"`), every other `src/**` file, every `exports` entry, any `org.*` schema or SQL migration (none in this change), `src/identity/credential-repo.ts`, `src/stations/directory.ts`, `src/masters/overlay.ts`, `src/identity/page-persons-sql.ts`.
