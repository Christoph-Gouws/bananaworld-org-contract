# Test results — CR-ORG-CONTRACT-006 (change-06)

Date 2026-12-12 · Branch `change/cr-org-contract-006` · Package `@bananaworld/org-contract` 0.11.1 → **0.12.0**.
Environment: Node v24.22.1, pnpm 10.33.2, throwaway `postgres:16` container `chg-cr-org-contract-006-pg` on port 5433 (`--rm`; removed with `-v`; verified none left).

## Commands run on the final tree

| Command | Result |
|---|---|
| `pnpm format:check` | PASS — all `src/**/*.ts` and `tests/**/*.ts` Prettier-clean |
| `pnpm typecheck` | PASS — `tsc --noEmit`, no errors |
| `pnpm test:unit` | PASS — 19 files, **153/153** |
| `TEST_DATABASE_URL=postgres://postgres:postgres@localhost:5433/postgres pnpm test:integration` | PASS — 10 files, **85/85** |

Not run, because the package has no such script: `pnpm lint` (no lint script in `package.json`), `pnpm audit:deps` (no audit script). See known-issues.md KI-2, KI-3.

## Red state before the change (same worktree, locked tests present, no code yet)

Unit 146/152 (6 failures, all in the locked `cr-org-contract-006-audit-word.test.ts`). Integration 80/83 (3 failures, all in the locked integration file). Typecheck: 2 errors in the locked files (`"login_email_change"` not in `AuditAction`). These are the expected failing state the locked tests were written to produce.

## Acceptance criteria — explicit verdicts

| # | Criterion (from the approved plan) | Verdict | Proof |
|---|---|---|---|
| AC-1 | `login_email_change` is in `AUDIT_ACTIONS` as the 20th word; the 19 existing words keep spelling, order and position | MET | locked unit T1, T2, T3 — green |
| AC-2 | Only the exact spelling is added; no near-miss word | MET | locked unit T2 near-miss check — green |
| AC-3 | Consumer label "Sign-in email changed" travels with the word (JSDoc + README) | MET | locked unit T7 (JSDoc), T8 (README "Release 0.12.0" section names word, label, CR-ORGADMIN-023) — green |
| AC-4 | Stand-in `org.audit_log` action CHECK admits exactly `AUDIT_ACTIONS` | MET | locked integration T4 — green; new `audit-actions-standin.test.ts` — green |
| AC-5 | A producer typed on `AuditAction` (app-path writer) records the word end to end on real Postgres; a near-miss is refused with 23514 | MET | locked integration T5 (three tests: writer row persisted with `app_code`/`entity`/`entity_id`/`outcome`; all 20 words admitted; `login_email_changed` → 23514) — green |
| AC-6 | `package.json` version is 0.12.0 | MET | locked unit T9 — green |
| AC-7 | Export map unchanged; other audit sets, `SYSTEM_ACTOR_ID`, `AUDIT_REDACTED_COLUMNS`, `AUDIT_SESSION_VARS` and `ORG_CONTRACT_VERSION` (`"0.4.2"`) unchanged | MET | locked unit T10 — green; unedited `cr-org-contract-003-surface.test.ts` — green |
| AC-8 | Additive only: no existing export removed, renamed or re-typed; no default changed; no consumer behaviour change | MET (package side) | diff inspection (changed-files.md); surface test green. The consumer re-search is NOT re-run this session — see known-issues.md KI-1 |
| AC-9 | No `org.*` schema change and no migration file | MET | `git status`: no SQL file added; the stand-in CHECK in `tests/integration/setup.ts` is test fixture, not an `org.*` migration |
| AC-10 | No consumer pin bumped; no tag created | MET | nothing outside this worktree touched; no tag or push of a tag |

## Manual verification

N/A — the change draws no control, column, screen, panel, badge or message (a data-contract package). No browser proof is owed; see milestone-evidence.md "UI / browser proof".

Overall QA verdict: **PASS**
