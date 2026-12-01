# Test results — CR-ORG-CONTRACT-005

Commands (throwaway `postgres:16` container `chg-cr-org-contract-005-pg` on port 5433, removed with `docker rm -f -v` afterwards; CI runs `postgres:17`, which this run did not use):
- `pnpm format:check` — clean (Prettier, all `src/**` and `tests/**`).
- `pnpm typecheck` — clean.
- `pnpm test:unit` — 14 files, **104/104 passed** (90 existing, 14 new in `tests/unit/person-read-email-visibility.test.ts`; `tests/unit/list-persons.test.ts` edited mechanically, every asserted value unchanged).
- `TEST_DATABASE_URL=… pnpm test:integration` — 8 files, **79/79 passed** (66 existing, all unedited; 13 new in `tests/integration/person-read-narrowed.test.ts`).
- Ad hoc, evidence only: `pnpm exec tsc --noEmit --noUnusedLocals --noUnusedParameters` — clean. The project tsconfig is unchanged.
- Baseline before any edit: unit 90/90, integration 66/66 (matches the handover).

## Acceptance criteria (plan §1 and §6)
| Criterion | Test | Verdict |
|---|---|---|
| AC-1 — Req 1: `find*` reads return `email: null` on a narrowed role; same rows otherwise | T2 (integration), unit by-id tests | MET |
| AC-2 — Req 1, visible path identical | T1 (integration), unit visible-text test | MET |
| AC-3 — Req 2: by-email reads throw `PersonEmailNotVisibleError` on a narrowed role, for existing and missing emails; tx stays usable | T3 (integration), unit throw test | MET |
| AC-4 — Req 2: `findActivePersonByEmail` inherits the throw | T3 + unit | MET |
| AC-5 — Req 3: `listPersons` name-only on a narrowed role, never errors; email-only query returns `[]` | T4 (three cases) | MET |
| AC-6 — Req 4: `pagePersonsByIds` unchanged | T5 | MET |
| AC-7 — Req 5: contract tests against a real Postgres with a narrowed role | T0–T8 (13 tests) | MET |
| AC-8 — No caching across pooled transactions | T6 + unit "probe on every call" | MET |
| AC-9 — Inherited privilege counts as visible | T7 | MET |
| AC-10 — `findPersonByLogin` stays loud on a narrowed role (pins the recorded edge) | T8 | MET |
| AC-11 — Additive: existing suite green, unedited except the one mechanical unit edit | all 66 existing integration tests unedited; the 90 existing unit tests green, with one file edited mechanically and no asserted value changed | MET |
| AC-12 — Release v0.11.0 with release notes naming the behaviour change | `package.json` 0.11.0; README section | MET |

## Existing-caller check (the additive claim), in this repo
Every in-repo caller of the person reads was checked by search (the plan's terms, re-run at build):
- `src/contract/resolver.ts` `resolveIdentity` by id / email / login: visible path unchanged; narrowed by-email fails loudly (named error), as the plan intends.
- `src/auth/station-pin.ts:177` `findPersonById`: visible path unchanged; reads no email.
- `src/identity/access-status.ts`: switched to email-free reads. Output unchanged (it never used email); query count still two, pinned by `tests/integration/access-status.test.ts` (unedited, green).
- `src/auth/station-attribution.ts`: visible path runs the same SQL text; `tests/integration/overlay-directory-session.test.ts` (unedited) green.
- `src/identity/page-persons-sql.ts`, `credential-repo.ts`: untouched; neither names email.

Consumer repos (DC, PH, CRM, RMS, Org Admin, Manga Verde) were **not** re-searched in this session: they sit outside the worktree, and the read access was refused. The plan's §5.2 audit stands as the record, and a new named export cannot change a caller that does not import it. Packhouse and DC re-pin later, against the merged sha.

Overall QA verdict: PASS
