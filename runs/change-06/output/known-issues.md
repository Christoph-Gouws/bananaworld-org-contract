# Known issues — CR-ORG-CONTRACT-006 (change-06)

- **KI-1 · Consumer caller re-search not re-run (open for the reviewer).** The plan (§5.2, §9) asks the build to re-run the DC, CRM and RMS `tests/` searches. This session is confined to its own worktree, and those repos live outside it, so the searches were not run. The plan-time results stand (§5.2: DC, CRM, RMS, PH and Org Admin do not couple to the package's audit vocabulary in a way the widening breaks). Reviewer: re-run the plan §7 search terms over those `tests/` folders before merge.
- **KI-2 · No lint script.** `package.json` has no `lint` script, so `pnpm lint` was not run. `pnpm format:check` (Prettier) is the style gate and is clean.
- **KI-3 · No dependency audit script.** No `audit:deps` script exists in this package; the audit was not run.
- **KI-4 · Plan premise drift.** None that changed the approach. The repo has no project `CLAUDE.md`, `CONTEXT.md`, `ANCHORS.md` or cross-system change register, as the plan recorded. Recorded, not a blocker.
- **KI-5 · Estate ledger drift (not this change's).** The close pre-flight reports registry↔ledger drift for other engagements (bananaworld-ph, fleetworx and several others). Advisory; not touched by this change.
- **KI-6 · Estate template not readable from this session.** The `_kernel/universal-templates/MILESTONE_EVIDENCE_TEMPLATE.md` read was denied. The evidence pack mirrors the change-05 pack, which was built from that template.
