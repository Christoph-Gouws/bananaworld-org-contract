# Known issues — CR-ORG-CONTRACT-005

- **Plan premise drift, handled under the approved rule (carry on, no stop):**
  - `src/auth/station-attribution.ts:43` names `email`. The plan said "name/status only". Applied the rule: `email: null` on a narrowed role (A1).
  - `tests/integration/access-status.test.ts:217` pins the batch read at two queries. The plan said access-status "gets the probe for free". Switched access-status to email-free reads, output unchanged (A2).
  - `src/contract/resolver.ts:68` (`findPersonByEmail`) and `src/auth/station-pin.ts:177` (`findPersonById`) were missed by the plan. Both inherit the approved behaviour by delegation; neither needed a code change. Recorded as rule sites.
- **Repo instruction files absent:** the repo root has no `CLAUDE.md` or `CONTEXT.md`. Both reads failed. The brief's orientation list named both; I worked from the handover and the plan.
- **Consumer repos not re-searched:** the plan asked for a per-consumer re-run of its search terms. Those repos sit outside the worktree, and read access was refused. The plan's §5.2 audit stands as the record for that claim.
- **Estate guide unreadable here:** `GUIDE-RC-05` (`REFACTORING_GUIDE.md`) sits outside the permitted read paths. The file-size fix is a responsibility split, not a line trim, but I could not check it against the guide's text.
- **CI runs Postgres 17:** the local run used `postgres:16`. The SQL used is version-neutral; CI will confirm 17.
- **No `audit:deps` script** in `package.json`, so no dependency audit was run.
- **No design ratchet:** the repo has no `scripts/quality/design-ratchet.mjs`.
- **Estate compliance heartbeat:** `organization/COMPLIANCE_REGISTER.md` line 1 is outside the permitted read paths. Not read in this session; the close pre-flight did not report it.
- **`ORG_CONTRACT_VERSION` is still `"0.4.2"`** while the package is 0.11.0 (carried debt, see `technical-debt.md`).
