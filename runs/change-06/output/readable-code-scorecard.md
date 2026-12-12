# Readable Code Scorecard

> 🔴 **MACHINE-FILLED — the template is filled, never rewritten (MWP Rule 9).** The `Actual` and
> `Status` cells of the machine-decided rows were produced by `organization/scripts/quality-sensors.mjs`
> and must not be edited by hand; a disagreement with a count is a bug in the sensor, and it gets
> fixed there. The rows marked **JUDGMENT** are NOT decided and are the session's to answer — with
> the finding, not with a fresh criterion of its own. The one verdict is the **Status** row of the Result table: it stays INCOMPLETE until every judgment row carries a verdict, then the session sets it to PASS or BLOCKED there, and nowhere else.

`
Project:        D:\Projects\Team Builder\organization\scripts\change-runner\state\worktrees\CR-ORG-CONTRACT-006
Epic:           CR-ORG-CONTRACT-006
Milestone:      CR-ORG-CONTRACT-006
Date:           2026-12-12
Scored by:      quality-sensors.mjs (machine rows) + Code Reviewer and Refactor Agent (judgment rows)
Triggered by:   Stage 05 revision and simplification
`

Scoring is mechanical. Each check produces a count or yes/no, compared against a fixed threshold. Subjective verdicts ("pass with notes", percentages) are not permitted.

---

## Mechanical Checks

| # | Dimension | What to count | Where to look | Pass | Actual | Status |
|---|---|---|---|---|---|---|
| 1 | No deep nesting | Functions with control-flow nesting deeper than 3 levels (use guard clauses, early returns, or extract) | Changed code files | 0 | 0 | PASS |
| 2 | No non-trivial duplication | Business rules, validation, permission checks, error handling, or calculations duplicated across ≥2 files | Changed code files | 0 | 0 | PASS |
| 3 | Names communicate purpose | Single-letter identifiers (except loop counters i/j/k/x/y) OR misleading names | All identifiers in changed code | 0 | — | PASS (judgment) · the one single-letter callback parameter in the new test was renamed `m` → `match` before this verdict; the rest are descriptive (`readActionCheckWords`, `words`, `rows`) |
| 4 | Function size | Functions exceeding 50 lines without documented justification | Changed code | 0 | 0 | PASS |
| 5 | File size | Files exceeding 300 lines without documented justification. **Out of scope: machine-generated files** (e.g. an OpenAPI snapshot, generated API types, lockfiles) - name the generating command in the evidence; the rule applies to everything people write | Changed files | 0 | 0 | PASS |
| 6 | No dead code | Unused imports, unreachable code, or unused variables flagged by static analysis | ESLint unused-vars / ts-prune / equivalent | 0 | — | PASS (judgment) · `tsc --noEmit` clean; every import in the new test file (`afterAll`, `beforeAll`, `beforeEach`, `Client`, `AUDIT_ACTIONS`, `SYSTEM_ACTOR_ID`, `connect`, `resetOrgSchema`, `testDatabaseUrl`) is used. No lint script exists in this package (see known-issues.md) |
| 7 | No commented-out code | Blocks of commented-out code (excluding inline comments that explain non-obvious logic) | Changed code | 0 | 0 | PASS |
| 8 | No magic numbers | Hardcoded numeric or string literals carrying business meaning without a named constant (loop bounds and array indices excluded) | Changed code | 0 | — | PASS (judgment) · the only new production literal is the word itself, which is a row of the `AUDIT_ACTIONS` table (the table is the named source of truth). Test literals (`"login_email_change"`, `1`) are expectations, not business constants |
| 9 | Wiring-point discipline | Outside-world clients (DB pools/clients, auth/storage/admin clients, mailers, messaging or external API clients) constructed outside a designated wiring module — i.e. inside route handlers, components, or business-logic modules (QUALITY-DI-001; wiring points declared in TECHNICAL_ARCHITECTURE.md §10.1) | Changed code files | 0 | 0 | PASS |
| 10 | One seam per vendor | Vendor SDK/API imports (type-only imports excluded) in changed code outside the service's single seam module (QUALITY-DI-002; seam modules declared in TECHNICAL_ARCHITECTURE.md §13) | Changed code files | 0 (N/A if no external-service code touched) | — | N/A (judgment) · no external-service code touched. The only `pg` import in the changed files is in the test fixture (`tests/integration/setup.ts`), which is unchanged in that respect |
| 11 | Injected clock at time boundaries | Time-boundary business rules (cutoffs, expiry, effective-dating, grace windows) reading the ambient clock internally instead of taking time as a parameter, or lacking a fixed-date test (QUALITY-DI-003) | Changed business-rule code + its tests | 0 (N/A if no time-boundary logic touched) | — | N/A (judgment) · no time-boundary logic in the changed files |

---

## Result

| | |
|---|---|
| Dimensions passing | 6 of 11 machine-decided; 5 awaiting judgment |
| Dimensions blocked | 0 |
| **Status** | **PASS** |

PASS requires every dimension to meet its pass threshold. BLOCKED if any dimension fails.

---

## Blocking Items

None from the machine-decided dimensions. The judgment dimensions above are still owed an answer.

---

## Risk Acceptances

The project owner may accept specific failing items in writing. Each acceptance must reference the failing dimension, the specific items being accepted, the rationale, the owner name, and the date. A risk-accepted item does not count as a failure for the Status above.

If none: "None."