# Changed files — CR-ORG-CONTRACT-005 (change-05)

Every file this change touches. Stage 05 reviews only these.

## Source (ships in the package)
| File | Change |
|---|---|
| `src/identity/email-visibility.ts` | NEW, internal (not a subpath export). `emailVisible(db)` probe and `PersonEmailNotVisibleError` |
| `src/identity/person-picker.ts` | NEW, internal split (`listPersons`, its constants and types moved here from person-read; re-exported by person-read, so the subpath surface is unchanged) |
| `src/identity/person-shared.ts` | NEW, internal: `UUID_RE` and `escapeLike`, shared by person-read and person-picker |
| `src/identity/person-read.ts` | probe + email-free SELECT; six `find*` reads use the probed SELECT; `findPersonByEmail` throws on a narrowed role; NEW `findPersonByIdNoEmail` and `findPersonsByIdsNoEmail`; the picker section removed (now `person-picker.ts`, re-exported here); `UUID_RE` and `escapeLike` imported from `person-shared.ts`; docs. `pagePersonsByIds` untouched |
| `src/identity/access-status.ts` | email-free reads (`findPersonByIdNoEmail`, `findPersonsByIdsNoEmail`) instead of the probing reads; output unchanged |
| `src/auth/station-attribution.ts` | probe; selects `p.email` on a visible role, `null::text as email` on a narrowed role; table names resolved before any query |
| `src/index.ts` | re-export `PersonEmailNotVisibleError` on the root barrel (one name) |
| `package.json` | `version` 0.10.0 → 0.11.0 |

## Tests
| File | Change |
|---|---|
| `tests/unit/list-persons.test.ts` | mechanical: assertions read the data statements (filtered by `from org.person`), not `calls[0..2]`; every asserted value unchanged |
| `tests/unit/person-read-email-visibility.test.ts` | NEW, scripted fake connection: probe true / false / no-row, one probe per call, zero-call short-circuits, listPersons narrowed text |
| `tests/integration/person-read-narrowed.test.ts` | NEW, real Postgres, narrowed role with the CR-ORGADMIN-014 column set: T0–T8 |

## Docs and run records
| File | Change |
|---|---|
| `README.md` | "What it carries" bullet; new section "Narrowed logins and email (v0.11.0) — behaviour change" |
| `runs/current/logic-plan/CR-ORG-CONTRACT-005.md` | build addendum (A1–A3) and Rule-sites rows added (plan addendum, not a rule change) |
| `runs/change-05/**` | this archive |
| `source-documents/active/DECISION_LOG_CHANGE_CONTROL.md` | CHANGE/DECISION entry for CR-ORG-CONTRACT-005 |
| `runs/current/SESSION_HANDOVER.md`, `runs/current/active-milestone.md` | reconciled (names CR-ORG-CONTRACT-005 in full) |

Not changed: `src/identity/page-persons-sql.ts`, `src/identity/credential-repo.ts`, `src/contract/resolver.ts`, `src/auth/station-pin.ts`, `tests/integration/*` (existing files unedited), `src/index.ts` `ORG_CONTRACT_VERSION`, any `org.*` schema, any SQL migration (none in this change).
