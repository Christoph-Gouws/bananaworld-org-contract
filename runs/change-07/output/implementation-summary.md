# CR-ORG-CONTRACT-007: implementation summary

## Built

- `vitest` 2.1.9 → 4.1.12; `vite` added as a dev dependency at 7.3.8 (was 5.4.21, transitive).
- `pnpm.overrides` for `postcss`, `nanoid` and `source-map-js`. All three are needed: a resolve without
  them keeps postcss 8.5.16, nanoid 3.3.15 and source-map-js 1.2.1. Now 8.5.35, 3.3.20, 1.3.0.
- `tests/unit/cr-org-contract-007-tool-versions.test.ts` (2 tests): version floors for vitest and vite,
  read from the lockfile. Both fail on the old lockfile and pass on the new one.
- No existing test edited; `vitest.config.ts`, `ci.yml` and `src/` unchanged.
- bcryptjs, jose, pg, typescript and prettier stay at the same locked versions. `version` stays 0.12.0.

Nothing had moved since the plan.

## Acceptance

| | Result |
|---|---|
| Audit | Before: 21 findings (4 critical, 5 high, 11 moderate, 1 low), and 21 open Dependabot alerts (GitHub grades them 5 critical, 3 high). Critical and high alerts, with the version now locked: vitest (fixed in 3.2.6, now 4.1.12), tinypool (fixed in 2.1.2, no longer installed), vite (fixed in 6.4.6, now 7.3.8), postcss (fixed in 8.5.18, now 8.5.35), source-map-js (fixed in 1.2.2, now 1.3.0). After: `pnpm audit` reports none. No exceptions. GitHub closes the alerts after merge. |
| Tests | Unit 153 → 155, integration 85 → 85, none skipped. All 153 earlier unit test names are still listed. Integration names were not compared (the baseline listing came out empty without a database); those test files are unchanged. |
| Published output | `pnpm pack`: the same 33 files; only `package.json` has a different hash (`devDependencies`, `pnpm`). |
| End-to-end, build, lint | Not applicable: this package has none. Not run. |

## Why existing callers are unaffected

Consumers receive the same `src/`, `exports` and runtime `dependencies`. pnpm applies overrides only from
the project being installed, so these have no effect in DC, CRM, RMS, Org Admin or Packhouse. Each is
pinned to an earlier commit and needs no pin move.

## Commands run

| Command | Result |
|---|---|
| `pnpm install --frozen-lockfile` | pass |
| `pnpm format:check`, `pnpm typecheck` | pass |
| `pnpm test:unit` | 155 passed |
| `pnpm test:integration` (throwaway Postgres 16) | 85 passed |

Local runs used Node 24.22.1; Node 20 is proven by CI only.

pnpm reports the `esbuild` install script as not run; tests start and pass without it.

No screen, database or operator-visible change, so no browser proof; this package has no operator SOP.
