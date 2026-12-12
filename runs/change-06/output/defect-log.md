# Defect log — CR-ORG-CONTRACT-006 (change-06)

| # | Found where | Defect | Status |
|---|---|---|---|
| D-1 | Stage 05, readable-code scorecard row 3 (names) | Single-letter callback parameter `(m) => m[1]` in the new `tests/integration/audit-actions-standin.test.ts` | FIXED — renamed to `match`; re-ran format, typecheck, unit and integration green |

Open defects: **0**.

Not defects: the failing locked tests and the two typecheck errors before the change were the expected red state, recorded in test-results.md, not defects in the build.
