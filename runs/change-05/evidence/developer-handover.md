# Developer handover — CR-ORG-CONTRACT-005

**Current state:** built on branch `change/cr-org-contract-005`, package v0.11.0, additive, no SQL migration. Unit 104/104, integration 79/79 against a throwaway Postgres 16. Evidence: runs/change-05/output/test-results.md. The narrowed-role behaviour is proven by the 13 tests in `tests/integration/person-read-narrowed.test.ts`.

**Next agent / next action:** the conductor runs the reviews, opens the PR, and merges on green. **After merge: tag the MERGED main sha `v0.11.0` and push the tag**, never a branch sha (KI-M001E19-002). I did not tag or push a tag. Then Packhouse (XSYS-PH-005) and DC (XSYS-DC-014) move their pins to that merged sha. CR-ORGADMIN-014's column narrowing is applied to production only after both pins are live.

**Where the work is:** `src/identity/person-read.ts` (probe and narrowed reads), `src/identity/email-visibility.ts` (probe and error), `src/identity/person-picker.ts` (the picker, split out), `src/identity/person-shared.ts` (shared `UUID_RE` and `escapeLike`), `src/identity/access-status.ts` and `src/auth/station-attribution.ts` (the two call-site changes). Build addendum: runs/current/logic-plan/CR-ORG-CONTRACT-005.md.

**Do not:** bump any consumer pin from this package's change; change `ORG_CONTRACT_VERSION` (debt, runs/change-05/technical-debt.md); re-add the picker to `person-read.ts` (it would breach the file-size limit).
