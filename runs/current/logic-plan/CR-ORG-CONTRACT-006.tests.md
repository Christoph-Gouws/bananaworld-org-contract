# CR-ORG-CONTRACT-006 — locked acceptance tests (independent test writer)

> Written 2026-12-12 from the approved plan (`CR-ORG-CONTRACT-006.md`) before any code existed. Nothing was run (no shell in this session).
> The plan has no "AC-n" labels, so test titles name its **request items** (§1, items 1–4) and its **planned tests** (§6, T1–T6). T7–T10 are extra checks on the plan's §1 item 2, §1 item 4 and §5.2.

## Test → criterion map

| File | Test | Proves (plan reference) |
|---|---|---|
| `tests/unit/cr-org-contract-006-audit-word.test.ts` | T1 AUDIT_ACTIONS contains login_email_change on the root barrel and the ./standards subpath | §1 item 1 / §6 T1. Both import paths Org Admin uses show the same list |
| same | T2 AUDIT_ACTIONS is exactly the 20-word list, in order, with login_email_change last | §1 item 3a / §6 T2: the exact-list lockstep pin |
| same | T2 only the exact approved spelling is added (no near-miss word) | §6 T2 (must NOT happen: a wrong spelling of the word) |
| same | T3 the 19 existing words keep their spelling, order and positions; no word is duplicated | §6 T3 / §2 "appending keeps every existing index" |
| same | T1 AuditAction and the app-path writer input accept login_email_change | §2 type effect: `AuditAction` widens by one, so a producer (`AppAuditInput.action`) can pass the word. This is a **compile-time** check (`pnpm typecheck`): it fails typecheck until the word is added, by design |
| same | T7 the JSDoc on login_email_change in src/audit/standard.ts names the label 'Sign-in email changed' | §1 item 2 / §2: the label lives in the JSDoc just above the word (between `"invite_send",` and `"login_email_change",`) |
| same | T8 the README has a 'Release 0.12.0' section naming the word, its label and CR-ORGADMIN-023 | §1 item 4 / §4 README row. Heading must start `## Release 0.12.0` (the repo's convention, e.g. `## Release 0.11.1 — …`) |
| same | T9 package.json version is 0.12.0 (the next minor after 0.11.1) | §1 item 4 |
| same | T10 the package export map is unchanged (no subpath added or removed) | §4 "No `exports` change" / §5.2 "Export surface: no name added, removed or renamed" |
| same | T10 the other audit sets, the system actor and ORG_CONTRACT_VERSION are unchanged | §4 "Not touched" (app codes, outcomes, deny layers, redacted columns, session vars, `ORG_CONTRACT_VERSION` = `"0.4.2"`) |
| `tests/integration/cr-org-contract-006-audit-word.test.ts` | T4 the stand-in action CHECK admits exactly AUDIT_ACTIONS (no more, no fewer) | §1 item 3b+3c / §6 T4. Reads the CHECK on `org.audit_log.action` via `pg_get_constraintdef` and compares its value set to the sorted `AUDIT_ACTIONS` |
| same | T5 the package's app-path writer records a login_email_change entry | §6 T5: end to end through `beginAppAudit` + `writeAppAudit` → one `org.audit_log` row |
| same | T5 every word in AUDIT_ACTIONS (all 20) is admitted by the stand-in CHECK | §6 T4/T5: the stand-in is a full superset, not just the new word |
| same | T5 a near-miss word ('login_email_changed') is refused by the CHECK with 23514 | §6 T5 refusal path (must NOT happen: an unknown word recorded) |
| (existing, unedited) `tests/unit/cr-org-contract-003-surface.test.ts` | all | §6 T6: no export name changes. Not written here; the builder must leave it unedited and green |

## For the builder

- The integration test needs the builder's planned edit to `tests/integration/setup.ts` (add `'login_email_change'` to the stand-in action CHECK). That file is not locked; my integration file is.
- The plan also names a builder test file `tests/integration/audit-actions-standin.test.ts` and an edit to `tests/unit/contract-pins.test.ts`. Those are the builder's own lockstep edits and are not affected by these locked files. They duplicate T2/T4 here, which is harmless.
- **CI:** the integration file uses the repo's convention `testDatabaseUrl() ? describe : describe.skip`. CI (`.github/workflows/ci.yml`) sets `TEST_DATABASE_URL` for `pnpm test:integration`, so it runs in CI. No feature switch is involved.

## Not tested, and why

- **Property tests:** not applicable. The change has no stock, money, quantities or balances. It adds one word to a fixed list, and the exact-list and CHECK-equality tests already cover every case.
- **The label as people see it in the history screen** ("Sign-in email changed" in Org Admin's `ACTION_LABELS`): that is CR-ORGADMIN-023's work in another repo (seam S3). Here, only the JSDoc and README wording are testable.
- **The live `org.audit_log` CHECK:** an owner-applied Org Admin migration in CR-ORGADMIN-023 (seam S2). This repo can only test its stand-in.
- **Consumers render byte-identically (§5.2):** the consumers are other repos pinned by git sha, so a test here cannot reach them. The builder's caller re-check in `runs/change-06/` is the evidence for that. Within this package, T10 and the existing surface test cover it.
- **Tag `v0.12.0` on the merged sha:** a post-merge owner step, not code.
