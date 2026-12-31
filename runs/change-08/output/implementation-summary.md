# CR-ORG-CONTRACT-008: implementation summary

## Built (release 0.13.0, additive only)
- `readMaster` for `legal_entity` also selects `t.registered_address`, last.
- All three stub companies carry `registered_address` (multi-line, one line, `null`).
- The stand-in `org.v_master_legal_entity` in `tests/integration/setup.ts` has the column.
- README release note; version 0.13.0.
- `cr-org-contract-006-audit-word.test.ts` T9 now asserts a version floor (authorised by the plan).
- New tests: `tests/unit/cr-org-contract-008-registered-address.test.ts` and
  `tests/integration/cr-org-contract-008-registered-address.test.ts`.

## Ordering condition (plan step 0)
This build did not query production. It rests on the owner's recorded answer: "Checked, the address
saves on live. Build it."

## Existing callers
- In this repo, the plan's search terms turned up no new site. `overlay.ts` names its own columns
  (`id, name, status`) and the other four master selects are unchanged.
- Consumer apps (DC, CRM, Manga Verde, RMS, Packhouse, Org Admin) were **not re-read** in this
  build: the session could not read outside its worktree. The per-caller table in section 4 of the
  plan stands as the check. No consumer pin moved, so no app receives the change until it re-pins.

## Checks
- `pnpm format:check`, `pnpm typecheck`: clean. The package has no lint script.
- `pnpm test:unit`: 21 files, 161 passed.
- `pnpm test:integration` (throwaway Postgres 16): 12 files, 94 passed, 0 skipped. Two earlier runs
  failed with `ECONNRESET` on connecting to the container; the clean run used the same code.
- `pnpm audit`: no known vulnerabilities. No design-ratchet script in this repo.

## Not owed
- No screen or other drawn surface, so no browser check or screenshots.
- No operator SOP or user manual in this package, and nothing an operator sees changes here.

## Known debt
- `ORG_CONTRACT_VERSION` stays `"0.4.2"`; two locked tests pin it.
