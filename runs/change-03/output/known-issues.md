# Known issues — CR-ORG-CONTRACT-003 (change-03)

1. **Repo instructions not present.** This worktree has no root `CLAUDE.md` and no project `CONTEXT.md` (reads failed; the plan says the same). The plan and `runs/current/SESSION_HANDOVER.md` were used as the contract.
2. **Reference material outside the worktree was not readable in this session.** Reads of `_kernel/` (the milestone-evidence template and the scorecard guide entries `GUIDE-RC-*`, `GUIDE-CE-*`) were refused. The judgment rows in both scorecards were answered against the rows' own definitions in the generated scorecards, and the evidence pack follows the change-05 pack's layout.
3. **Pre-flight advisories outside this change.** The pre-flight listed ledger drift for other engagements (bananaworld-org-greenbag-sales, bananaworld-ph, fleetworx and others) and registry/ledger gaps. None of that is in this package; not run, because `engine-status.mjs --backfill` writes estate-wide and is not this change's to run.
4. **Pre-flight items this run produces** (SC-K-12-1/2/6/7/8) are written in this session: `changed-files.md`, `test-results.md`, `global-milestone-scorecard.md`, `developer-handover.md`, and the context-usage row.
5. **No lint script.** `package.json` has no `lint`; the repo's lint gate is `format:check`, which was run.
6. **No `audit:deps` script.** No dependency audit was run.
7. **Plan premise drift.** None. See implementation-summary.md.
