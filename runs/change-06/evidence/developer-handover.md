# Developer handover — CR-ORG-CONTRACT-006

**Current state:** built on branch `change/cr-org-contract-006`, package v0.12.0, additive, no SQL migration. Unit 153/153, integration 85/85 against a throwaway Postgres 16 (container removed). Evidence: runs/change-06/output/test-results.md. The locked acceptance tests (`tests/unit/cr-org-contract-006-audit-word.test.ts`, `tests/integration/cr-org-contract-006-audit-word.test.ts`) are unchanged and green.

**Next agent / next action:** the conductor runs the reviews on the pushed branch, opens the PR and merges on green. **Reviewer first:** re-run the consumer caller searches listed in runs/change-06/output/known-issues.md KI-1 (DC, CRM, RMS `tests/`; plan §7 search terms), which this session could not reach. **After merge:** the owner tags the MERGED main sha `v0.12.0`, never a branch sha (KI-M001E19-002). This session did not tag or push a tag. Then CR-ORGADMIN-023 re-pins Org Admin to that merged sha, adds the label "Sign-in email changed" to its `ACTION_LABELS`, and ships the live CHECK migration with the full 20-word set.

**Where the work is:** `src/audit/standard.ts` (the appended word and its JSDoc, the only production change); `tests/unit/contract-pins.test.ts` (containment and exact-list pins); `tests/integration/setup.ts` (stand-in CHECK); `tests/integration/audit-actions-standin.test.ts` (new guard); `package.json` (0.12.0); `README.md` (release section). Plan: runs/current/logic-plan/CR-ORG-CONTRACT-006.md.

**Do not:** bump any consumer pin from this package's change; change `ORG_CONTRACT_VERSION` (debt, runs/change-06/technical-debt.md); edit the two locked `cr-org-contract-006-audit-word` test files; add an `org.*` migration here (that is CR-ORGADMIN-023's, owner-applied).
