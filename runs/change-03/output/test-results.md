# Test results — CR-ORG-CONTRACT-003 (change-03)

Commands, run in this worktree after `pnpm install --frozen-lockfile` (Node v24.22.1, pnpm 10.33.2):
- `pnpm format:check` — clean (Prettier, `src/**` and `tests/**`).
- `pnpm typecheck` — clean. Before the build it failed on the locked file (`validUuids` not exported, TS2305), as the locked tests are meant to.
- `pnpm test:unit` — 18 files, **142/142 passed**. Before the build: 6 failing (the `validUuids` cases in `cr-org-contract-003-valid-uuids.test.ts`, and the surface AC-6 "version moves forward" test), the rest green.
- `TEST_DATABASE_URL=postgres://postgres:postgres@localhost:5433/postgres pnpm test:integration` — 8 files, **79/79 passed**, against a throwaway `postgres:16` container `chg-cr-org-contract-003-pg` on port 5433. Removed with `docker rm -f -v`; `docker ps -a` and `docker volume ls` showed nothing left. CI uses postgres:17; this run used postgres:16, as change-05 did.
- Ad hoc: `pnpm exec tsc --noEmit --noUnusedLocals --noUnusedParameters` — clean (the project tsconfig is unchanged).
- Locked tests: `tests/unit/cr-org-contract-003-{person-reads,surface,valid-uuids}.test.ts` are byte-identical to commit `8b1c76e` (`git diff --quiet 8b1c76e -- <files>`).
- Existing tests: no pre-existing test file was edited. `git diff --name-only origin/main -- tests` lists only the three locked files and the new `tests/unit/person-shared.test.ts`.

## Acceptance criteria (as numbered in the locked tests)
| Criterion | Test | Verdict |
|---|---|---|
| AC-1 — `validUuids` is the one id-list rule: malformed dropped, exact repeats removed, first-seen order, input not mutated, `UUID_RE` text and flags unchanged | `cr-org-contract-003-valid-uuids.test.ts` AC-1 (cases and seeded property vs an independent oracle); `person-shared.test.ts` | MET |
| AC-2 — every people list read sends exactly `validUuids(ids)`, or makes no call when none are valid; `listPersons` excludes only valid ids, `null` when none | `cr-org-contract-003-valid-uuids.test.ts` AC-2 property; `cr-org-contract-003-person-reads.test.ts` AC-2 | MET |
| AC-3 — the merged by-id twins keep today's statements, probe order, email-free reads with no probe, id sent as given in any case, zero calls for a malformed id | `cr-org-contract-003-person-reads.test.ts` AC-3; `cr-org-contract-003-valid-uuids.test.ts` AC-3 property (twin equality, probe counts) | MET |
| AC-4 — station attribution uses the shared id rule; a session id is looked up only when well-formed | `cr-org-contract-003-person-reads.test.ts` AC-4; `cr-org-contract-003-valid-uuids.test.ts` AC-4 property | MET |
| AC-5 — the export surface is unchanged: every root, `./person-read` and `./station-attribution` name still exported; no internal helper exported; every `exports` subpath kept; `person-shared` not exposed | `cr-org-contract-003-surface.test.ts` AC-5 | MET |
| AC-6 — package version moves past 0.11.0 (0.11.1); `ORG_CONTRACT_VERSION` stays `"0.4.2"` | `cr-org-contract-003-surface.test.ts` AC-6 | MET |

## Existing-caller check (the additive claim)
The change is internal: no exported name, signature, default, constant, subpath or SQL text moves.
- Every in-repo caller of the person reads was checked by search (the plan's terms, re-run at build; see implementation-summary): `src/contract/resolver.ts`, `src/auth/station-pin.ts` (`findPersonById`), `src/identity/access-status.ts` (batch and by-id reads), `src/auth/station-attribution.ts`, `src/identity/credential-repo.ts`, `src/stations/directory.ts`, `src/masters/overlay.ts`. Each produces the same rows, the same statement text and the same statement count for every input the existing and locked tests pin.
- Consumer repos (DC, PH, CRM, RMS, Org Admin, Manga Verde) are not in this worktree and were not re-searched in this session. The plan's consumer search (no consumer source outside this package under `teams/AI Dev Team 6/projects`) stands. A new internal helper cannot change a caller that does not import it, and no consumer pin moves in this change.

Overall QA verdict: PASS
