# Developer handover — CR-ORG-CONTRACT-003 (change-03)

**Current state:** built on branch `change/cr-org-contract-003`, package 0.11.1, internal, additive, no SQL. Unit 142/142, integration 79/79 against a throwaway postgres:16 (container removed). The clean-up is the one person-id list rule (`validUuids` in `src/identity/person-shared.ts`) plus the merged by-id twin reads. Evidence: runs/change-03/output/test-results.md.

**Next agent / next action:** the conductor runs the plan and security reviews, opens the PR and merges on green. No tag is created by a session. If the owner wants a release tag for 0.11.1, it goes on the MERGED main sha (never a branch sha, KI-M001E19-002). Consumers adopt at their own pace against the merged sha.

**Do not:** bump any consumer pin from this change; change `ORG_CONTRACT_VERSION` (debt, runs/change-03/technical-debt.md); extend `validUuids` to the four lookups that do not skip malformed ids (owner decision (b), a separate change); add a design ratchet (none exists in this repo).

**Judgment owed by the owner:** none beyond the approved plan. The owner's clarify questions: none recorded.
