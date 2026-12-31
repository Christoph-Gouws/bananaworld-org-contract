# CR-ORG-CONTRACT-008: Logic plan — publish the company's registered address (XSYS-CONTRACT-004, v0.13.0)

> Checked by reading `src/`, `tests/` and `package.json` at `b709d47` (branch head, same commit as `main`): **still missing.** `registered_address` appears nowhere in this package; the company read still asks for eight columns (`src/contract/master-read.ts:61-63`).
>
> **Ordering condition:** the runner's record for CR-ORGADMIN-027 shows phase `complete`, `productionApprovedAt` 2026-12-31T09:29:05Z and `productionAppliedAt` 2026-12-31T09:29:52Z. This session has no shell and **did not query production**. The build confirms it read-only first (step 0).
>
> Planned 2026-12-31 · Change Runner, headless. **Planning only: nothing was built, run or tested.**

<!-- OWNER-BRIEF-START -->
**What you'll get.** Org Admin can now hold each company's registered address, but the other apps can't see it yet. This job adds the address to the company details that all our apps share. The delivery note change can then print it.

**What you'll notice.** Nothing yet. No screen or document changes from this job alone. Each app gets the address only when it moves to the new version, and the delivery note change does that for the DC.

**Please confirm.** One of our older automatic checks insists that the shared package stays on its current version number, so it would block this and every later release. I'll change it to accept that version or any newer one. Nothing else about it changes.

**Not included.** Typing in the real addresses (you do that in Org Admin), the delivery note itself, and moving any app to the new version.

**Risks.** Low. Nothing the apps read today is changed or removed. The one danger is an app asking for the address before the live system can store it. Our records show that part went live today, and I'll check it on the live system before building.
<!-- OWNER-BRIEF-END -->

---

## 1. Current state

| Fact | Where |
|---|---|
| Company read selects `id, name, slug, status, functional_currency, default_language, registration_no, tax_no` | `src/contract/master-read.ts:61-63` |
| Three stub companies, same eight keys | `src/contract/stub-masters.ts:32-63` |
| Fixture stand-in `org.v_master_legal_entity` has the same eight columns | `tests/integration/setup.ts:150-155` |
| The Org Admin view appends `registered_address` last. It is nullable text, may hold several lines (LF), and the view's grants are kept | org-admin `db/migrations/20261231000001_legal_entity_registered_address.sql:15-27` |
| `MasterRow` is open (`[key: string]: unknown`), so no type changes | `src/contract/types.ts:72-76` |
| Version is 0.12.0. **Locked test T9 pins it exactly** | `package.json:3`; `tests/unit/cr-org-contract-006-audit-word.test.ts:154-156` |
| This repo has no `CLAUDE.md`, `CONTEXT.md`, `ANCHORS.md`, `FOUNDATION_QUICKREF.md` or cross-system register | glob |

## 2. The change

1. **Central read:** append `t.registered_address` to the `legal_entity` select, last. No filter key: nobody looks a company up by address. The value passes through untouched (null stays null, line breaks stay).
2. **Stub companies:** add `registered_address` to all three, obviously synthetic:
   - `LE_DC`: several lines, `"1 Stub Market Road\nStub Town\n0001"`
   - `LE_FARM`: one line, `"Stub Farm Road, Stubville"`
   - `LE_TRANSPORT`: `null`, so consumers also meet the empty case
3. **Fixture view:** add `registered_address text` to the stand-in table.
4. **Release 0.13.0:** `package.json`, plus a README section (section 6).
5. **Locked test T9:** change `toBe("0.12.0")` to "at least 0.12.0", and its title to match. This follows AC-6 in `cr-org-contract-003-surface.test.ts:228-229`. Without it, no later minor release can pass. This plan authorises that one assertion only; the rest of the file stays as it is. If the locked-test rules reserve the edit for the independent test writer, they make it. The new release's own test must also use a floor, not an exact version.

**Data model:** no `org.*` change. The column and view belong to Org Admin and already exist there.
**Permissions and scoping:** unchanged. `dc`, `crm`, `rms`, `mv` and `ph` may already read companies (`src/contract/scope.ts:35-49`), so each can receive the address once it re-pins. It is company data, not personal data.

**Not touched:** `types.ts`, `scope.ts`, `overlay.ts` (it selects only `id, name, status`), `src/index.ts`, `exports`, dependencies, and `ORG_CONTRACT_VERSION` (still `"0.4.2"`, known debt; two locked tests pin it).

## 3. Files

| File | Change |
|---|---|
| `src/contract/master-read.ts` | one column, plus a short comment naming the Org Admin migration |
| `src/contract/stub-masters.ts` | one key on three companies |
| `tests/integration/setup.ts` | one column |
| `package.json` | version |
| `README.md` | release note |
| `tests/unit/cr-org-contract-006-audit-word.test.ts` | T9 only |

New tests are in section 5. The record goes in `runs/change-08/`.

## 4. Existing callers, and why they are unaffected

Every app is pinned to a commit, so nothing reaches it until it moves its own pin. The table shows what happens **when it does**. Pins and code were read from each app's main checkout, which may trail its main branch.

| Consumer (pin) | Company reads | After a re-pin |
|---|---|---|
| **DC** (`e80328f`) | `src/lib/masters/repository.ts:189,295,306`; `src/lib/distribution-centre/repository.ts:42` | Both copy named fields into their own shape (`:224-235`; `:44-49`), so the new key is dropped. Same output |
| **CRM** (`e5ce4b7`) | `lib/legal-entity/index.ts:65` | `mapRow` picks named fields (`:46-55`). Same output |
| **Manga Verde** (`e5ce4b7`) | `lib/plant/legal-entity.ts:35,45` | `toSummary` picks named fields (`:22-30`). Same output |
| **RMS** (`9f7ce64`) | None. It reads `farm` and `asset` only (`central-masters.ts:184,258`) | Unaffected |
| **Packhouse** (`e80328f`) | None through `readMaster` (`src/server/estate/sites.ts:17`) | Unaffected |
| **Org Admin** (`d30ee24`) | Tests only: `master-read`, `master-parity`, `console-rbac` | The parity helper rejects unknown keys, so it must gain the key in the re-pin commit |

**Test databases that must gain the column when their app re-pins.** They build their own stand-in with eight columns, so a company read on the new version would fail there with "column does not exist":

- DC: `scripts/ci/supabase-ci-shim.sql:85-88`, `tests/integration/central-masters-switch.test.ts:43-45`, `tests/integration/central-site-steward-switch.test.ts:62-64`. **CR-DC-401 needs this; its request does not mention it.**
- Manga Verde: `tests/integration/purchase-followups.test.ts:237-238`.
- CRM: none found under `tests`, `scripts`, `supabase` or `db`.

The build repeats the caller searches and records the result in `runs/change-08/`.

## 5. Tests

| # | Proves | Kind |
|---|---|---|
| T1 | A central company read returns a multi-line address exactly as stored, line breaks included | integration |
| T2 | A company with no address returns the key with `null`, not a missing key | integration |
| T3 | The central row's keys are exactly the eight existing ones plus `registered_address` | integration |
| T4 | Every stub company has the same nine keys; at least one address has a line break and at least one is null | unit |
| T5 | The existing eight stub values are unchanged for all three companies | unit |
| T6 | The company select sent to the database keeps its eight columns in order, with `t.registered_address` last; the other four masters' selects do not mention it | unit, with a recording fake connection |
| T7 | The version is at least 0.13.0 and the README release section names the migration, the ordering rule and the parity helper | unit |

T1 to T4, T6 and T7 fail today; T5 is a regression guard. All existing tests pass unedited except T9. Integration tests **skip silently** without `TEST_DATABASE_URL`, so they must run against a throwaway Postgres (never a shared one, ENV-DEV-002), with zero skipped.

## 6. README release note: "Release 0.13.0 — the company's registered address"

It must say:

- `readMaster` for `legal_entity` now also returns `registered_address` (nullable text, may be several lines; print it with its line breaks).
- **Do not move to this version against a database without Org Admin migration `20261231000001`.** Every company read would fail, not just the address. This covers staging, local and CI databases as well as production, including hand-built stand-ins of the view.
- Org Admin's parity helper, `tests/integration/_helpers/masters.ts`, must gain `registered_address` in the **same commit** that later moves its pin.
- Pin the **merged** sha on main, never a branch sha. No consumer pin moves in this release. Only apps that need the address have to move.

## 7. Cross-app intersection map

| Seam | Writes | Reads | This change |
|---|---|---|---|
| `org.legal_entity.registered_address` | **Org Admin only** | nobody directly | not touched |
| `org.v_master_legal_entity` | nobody (Org Admin defines it) | this package, by named column | reads one more column |
| The package's company read | **org-contract** | DC, CRM and Manga Verde now; RMS and Packhouse are allowed | adds one key |
| Delivery note address | nobody (DC keeps no copy) | DC, in CR-DC-401 (XSYS-DC-017) | unblocks it; CR-DC-401 moves the DC pin |
| Org Admin parity helper | Org Admin | Org Admin's tests | release note only |

This repo has no cross-system register. The seam is already recorded as XSYS-CONTRACT-004 in Org Admin's register, which this change does not edit.

## Rule sites

No business rule changes.

Search terms used for the field sites: `registered_address`, `legal_entity`, `v_master_legal_entity`, `registration_number`, `readMaster`, `STUB_MASTERS`, `mastersMode`, `0.12.0`, and `create table/view org.v_master_legal_entity`.

## 8. Build steps

0. **Before any edit, confirm on production, read-only:** `select column_name from information_schema.columns where table_schema='org' and table_name='v_master_legal_entity' order by ordinal_position` returns the eight existing names plus `registered_address` last. Record the output. If the column is missing, or production cannot be read, **stop and report**; do not build on the runner's record alone.
1. Make the section 2 edits and add the tests. Run `format:check`, `typecheck`, `test:unit` and `test:integration`.
2. Write the release note, repeat the caller searches, and write `runs/change-08/`. Do not merge, tag or move any pin.

**After merge:** CR-DC-401 pins the merged main sha. Tagging `v0.13.0` on that commit is the owner's call, as with earlier releases.

**Rollback:** a consumer goes back to its previous pin. The database column can stay.

## 9. Epic?

No. It is one field on one existing read; five milestones cannot be named.

## 10. Open questions

None that block the build. The T9 edit is in the brief for the owner to confirm.
