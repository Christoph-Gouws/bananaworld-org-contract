# Changed files — CR-ORG-CONTRACT-006 (change-06)

Every file this change touches, against the base commit `fa5f79d` (main, package v0.11.1). Stage 05 reviews only the code files marked **code**.

| File | Status | Kind | What changed |
|---|---|---|---|
| `src/audit/standard.ts` | modified | code | appended `"login_email_change"` (with JSDoc carrying the label "Sign-in email changed") as the LAST element of `AUDIT_ACTIONS` |
| `tests/unit/contract-pins.test.ts` | modified | code (test) | added `login_email_change` to the containment list; added an exact-list pin of all 20 words in order |
| `tests/integration/setup.ts` | modified | code (test fixture) | added `'login_email_change'` to the stand-in `org.audit_log` action CHECK; SQL comment naming the target |
| `tests/integration/audit-actions-standin.test.ts` | added | code (test) | new guard: the stand-in CHECK value set equals sorted `AUDIT_ACTIONS`; a `login_email_change` row is admitted |
| `package.json` | modified | config | `version` 0.11.1 → 0.12.0 (no `exports` change) |
| `README.md` | modified | docs | new section "Release 0.12.0 — one new history word" |
| `runs/current/logic-plan/CR-ORG-CONTRACT-006.md` | added | plan | the owner-approved logic plan (committed for traceability, as prior changes did) |
| `runs/current/logic-plan/CR-ORG-CONTRACT-006.estimate.json` | added | plan | the plan's estimate file |
| `runs/current/SESSION_HANDOVER.md` | modified | handover | reconciled; names CR-ORG-CONTRACT-006 in full |
| `runs/current/active-milestone.md` | modified | handover | reconciled |
| `source-documents/active/DECISION_LOG_CHANGE_CONTROL.md` | modified | decision log | CHANGE/DECISION entry for CR-ORG-CONTRACT-006 |
| `runs/change-06/**` | added | evidence | Stage 04/05 artifacts, roll-ups, technical debt |

Locked acceptance tests (not changed; byte-identical to commit `5c6f076`):
- `tests/unit/cr-org-contract-006-audit-word.test.ts`
- `tests/integration/cr-org-contract-006-audit-word.test.ts`

No `org.*` migration file, no SQL migration, no `src/index.ts` or `src/standards.ts` change (re-exports by name, unaffected), no consumer pin.
