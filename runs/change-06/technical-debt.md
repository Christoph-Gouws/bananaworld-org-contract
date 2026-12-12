# Technical debt — CR-ORG-CONTRACT-006 (change-06)

- **`ORG_CONTRACT_VERSION` is still `"0.4.2"`** (`src/index.ts:28`) while `package.json` is 0.12.0. Carried from CR-ORG-CONTRACT-001 onward. Changing an exported constant's value is not additive, so it needs its own owner-approved change with a consumer check. Left alone here, as the plan (§10) and the locked tests (T10) require.
