# CR-ORG-CONTRACT-006: Logic plan — the history word `login_email_change` (XSYS-CONTRACT-003, v0.12.0)

> Checked `src/audit/standard.ts` on the branch head `fa5f79d` (= `main`, package **v0.11.1**, `package.json:3`), plus a repo-wide grep for `login_email_change`: **still missing**. `AUDIT_ACTIONS` ends at `"invite_send"` (`standard.ts:87`) and the word appears nowhere in `src/` or `tests/`. No released version carries it. (I have no shell in this session, so I could not list the git tags. The latest release is the `main` head, 0.11.1, and it does not contain the word.)
>
> Prerequisite for **CR-ORGADMIN-023** (owner, 2026-12-12). Planned 2026-12-12 · Solution Architect (lead) + QA and Test (planning) · Change Runner, headless.
> **This session only planned. Nothing was built, run or tested.** No source document, register, archive or other repo was edited.

<!-- OWNER-BRIEF-START -->
**What you'll get.** Staff-admin is getting the ability to change a person's sign-in email. Every change like that must appear in the history as its own entry, named "Sign-in email changed". The shared list of history entries that all our apps agree on doesn't have that entry yet. This job adds it and puts out a new numbered copy of that shared list. Staff-admin can then finish its job on top of it.

**Please confirm.** The new copy gets the next version number, and that number is marked only after this job is approved and merged.

**Not included.** The change-email feature itself, the screen, and the wording people see in the history. Those come in the staff-admin job that follows. No app moves onto the new copy here. Each app moves when it chooses to.

**Risks.** Very low. Nothing in any app looks or behaves differently from this job alone. Nothing records this entry until the staff-admin job ships.
<!-- OWNER-BRIEF-END -->

---

## 0. Orientation (verified this session)

| Fact | Where |
|---|---|
| Package at **0.11.1** on `main` (`fa5f79d`, CR-ORG-CONTRACT-003 merged). No epic or milestone is open. Last change folder is `runs/change-05/`, so this change lands in **`runs/change-06/`**. | `package.json:3`; `runs/current/active-milestone.md`; `runs/` listing |
| `AUDIT_ACTIONS` is a `const` tuple with 19 words. The account-desk block (EPIC-010) is `login_issue … invite_send` (`standard.ts:54-87`). `AuditAction` is derived from it (`:89`). | `src/audit/standard.ts` |
| Re-exported by name from the root barrel (`src/index.ts:198,205`) and the `./standards` subpath (`src/standards.ts:18,25`). The app-path writer types its `action` input as `AuditAction` (`src/audit/app-writer.ts:16,28`). | grep |
| The package's lockstep pin uses `toContain` over a 12-word list (`tests/unit/contract-pins.test.ts:62-79`). **No package test pins the exact list.** | |
| The integration stand-in `org.audit_log` copies the live action CHECK word for word (`tests/integration/setup.ts:95-108`). Its header says: "If org-admin re-cuts either, re-cut THIS in the same change." | |
| The package carries **no human labels** for actions. The labels live in Org Admin: `src/lib/audit/entry.ts:117-146`, `ACTION_LABELS: Record<string,string>`, with an unknown word falling back to `humanize()`. | org-admin repo |
| No `CHANGELOG`. Release notes are dated README sections (`README.md:67`, `:88`, `:127`). There is no `governance/CROSS_SYSTEM_CHANGE_REGISTER.md` and no project `CLAUDE.md`, `CONTEXT.md`, `ANCHORS.md` or `FOUNDATION_QUICKREF.md` in this repo. | glob |
| `ORG_CONTRACT_VERSION` is still `"0.4.2"` (known carried debt, not touched). The surface test AC-6 requires version ≥ 0.11.1 (`tests/unit/cr-org-contract-003-surface.test.ts:228-229`), and 0.12.0 satisfies it. | |

## 1. What the request asks, and how it maps

| # | Required | Plan |
|---|---|---|
| 1 | Add `login_email_change` to `AUDIT_ACTIONS` | Append it as the **last** element, at the end of the account-desk block, with a JSDoc in that block's style. Appending keeps every existing index and the order of the 19 words. |
| 2 | Label for consumers: "Sign-in email changed" | The package has no label map, and adding one would be a new export, which is out of scope ("nothing else"). The label goes **in the JSDoc** as the reader-facing wording the consumer must use. Org Admin's `ACTION_LABELS` entry is CR-ORGADMIN-023's job (seam S3). |
| 3 | Lockstep tests | (a) `contract-pins.test.ts`: add the word to the containment list, plus a new **exact-list** pin (all 20 words, in order). (b) `tests/integration/setup.ts`: add the word to the stand-in CHECK, so the stand-in matches the CHECK that CR-ORGADMIN-023 will apply. (c) A new integration test asserts that the stand-in's action CHECK admits exactly `AUDIT_ACTIONS`. That is the same guard Org Admin runs against live, so the package's own stand-in can never drift again (TD-M001-001 class). |
| 4 | Release the next minor | `package.json` 0.11.1 → **0.12.0**; a README section "Release 0.12.0 — one new history word". |

## 2. Data model + scoping

```ts
  /** A person's SIGN-IN EMAIL (their estate login identity) was changed by an admin.
   *  Reader-facing label: "Sign-in email changed" (consumers' audit viewers use this wording).
   *  Emitted by Org Admin only, the estate's sole login minter (strategy Rule 2), from
   *  CR-ORGADMIN-023 (XSYS-CONTRACT-003). Named in the login_* family: an admin acting on
   *  someone's login, NOT `login` (a person signing in themselves). */
  "login_email_change",
```

- **Type effect:** `AuditAction` widens by one literal. That is additive for every *producer* (it accepts one more value). It could only break code that *exhaustively consumes* the package type (`Record<AuditAction, …>`, or a `switch` with a `never` check). Section 5.2 shows that no consumer does this with the package's type.
- **No payload or redaction rule is added.** What goes in `before`/`after` for this event (for example, whether old and new emails are recorded) is CR-ORGADMIN-023's design. `AUDIT_REDACTED_COLUMNS` is unchanged.
- **No `org.*` change.** The live `org.audit_log` action CHECK is recreated by **Org Admin's** migration in CR-ORGADMIN-023 (owner-applied). This package only describes it.

## 3. Permission shape

None. No grant, role, writer path or SECURITY DEFINER surface changes. Who may *emit* the word is Org Admin's, enforced by its own authorization. The package lists the word and nothing more.

## 4. Files expected to touch

| File | Change |
|---|---|
| `src/audit/standard.ts` | append `"login_email_change"` plus its JSDoc after `"invite_send"` (`:87`) |
| `package.json` | `version` 0.11.1 → 0.12.0. No `exports` change. |
| `README.md` | new section "Release 0.12.0 — one new history word" (the word, the label, that only Org Admin emits it, that the live CHECK arrives with CR-ORGADMIN-023, that no consumer needs to re-pin unless it emits or exhaustively labels the word, and to tag the merged sha only) |
| `tests/unit/contract-pins.test.ts` | add the word to the containment list, plus a new `it` pinning the exact 20-word list |
| `tests/integration/setup.ts` | add `'login_email_change'` to the stand-in action CHECK (`:107`), and a header note naming CR-ORGADMIN-023 |
| `tests/integration/audit-actions-standin.test.ts` | **new**: reads the stand-in's action CHECK via `pg_get_constraintdef`, then asserts its value set `toEqual` the sorted `AUDIT_ACTIONS`, and that an insert with `login_email_change` succeeds |

**Not touched:** `src/index.ts` and `src/standards.ts` (they re-export by name, and no name changes), `app-writer.ts`, `AUDIT_APP_CODES`/`OUTCOMES`/`DENY_LAYERS`/`REDACTED_COLUMNS`, `ORG_CONTRACT_VERSION`, CI.

## 5. Proving the additive claim

### 5.1 The build runs
`pnpm format:check`, `pnpm typecheck`, `pnpm test:unit`, and `pnpm test:integration` against a throwaway Postgres (ENV-DEV-002). Every existing test must pass unedited, apart from the two lockstep edits above (they only *add* the word). The surface test (`cr-org-contract-003-surface.test.ts`) must pass unedited: no export name changes, and the version moves forward. Results go into `runs/change-06/output/test-results.md` as run, with counts.

### 5.2 Existing callers checked at planning (the build re-runs these), and why each is unaffected

| Consumer | What it uses (found by search) | Unaffected because |
|---|---|---|
| **Org Admin** | `src/lib/audit/audit-writer.ts:24,32` types `action: AuditAction` from `@bananaworld/org-contract/standards` (producer: widening is safe). `entry.ts:117` `ACTION_LABELS` is `Record<string,string>` (not exhaustive, so it still compiles). Tests: `tests/unit/audit-standard.test.ts:44-69` pins the **exact** 19-word list. `tests/integration/audit-actions.test.ts:84-86` requires live CHECK = `AUDIT_ACTIONS`. | Pinned by git sha, so nothing changes until it re-pins. When it re-pins (CR-ORGADMIN-023), its exact-list test and live-CHECK test **will fail by design** until that change also adds the word to its literal and ships its CHECK migration. That is exactly the lockstep the request describes, and it is that change's work. |
| **DC** | Own local `AuditAction` (`src/lib/audit/types.ts:12`) and `ACTION_WORDS: Record<AuditAction,…>` (`src/lib/audit-log/labels.ts:22`) are typed on **DC's** type, not the package's. No import of `org-contract/standards` and no `AUDIT_ACTIONS` in `src/`. | Not coupled to the package's audit vocabulary. Renders identically. |
| **CRM** | Own `CrmAuditAction` (`lib/audit/types.ts:13`); no package audit import in `lib/` or `app/`. | Same: not coupled. |
| **RMS** | Own `RMS_AUDIT_ACTIONS` (`src/lib/audit/standard.ts:23`), used by its viewer filter (`AuditLogView.tsx:272`). It imports only `beginAppAudit` from `org-contract/audit-writer` (`signin-pass.ts:21`), which does not take an action. | Its viewer lists RMS's own words. Not coupled. |
| **Packhouse** | No `AuditAction`/`AUDIT_ACTIONS` in `src/`. | Not coupled. |
| **Inside the package** | `app-writer.ts:28` (input type, producer). | Widening only; still compiles. |

- **Defaults:** none changed. **Export surface:** no name added, removed or renamed. One literal added to an existing exported tuple, and its derived union widens by one.
- **Behaviour:** nothing emits the word until CR-ORGADMIN-023, so no history entry and no screen changes anywhere.

### 5.3 Pins and the release tag
- **No consumer pin is bumped.** Org Admin re-pins in CR-ORGADMIN-023 against the **merged main sha** (KI-M001E19-002).
- **Tag `v0.12.0`** goes on the merged main commit after merge, never a branch sha. It is the owner's call, and the build session neither tags nor pushes a tag. `runs/change-06/evidence/developer-handover.md` names the post-merge step and the merged sha that CR-ORGADMIN-023 must pin.

## 6. Tests (QA and Test, planned, nothing run)

| # | Proves | Test |
|---|---|---|
| T1 | the word is in the standard | `contract-pins`: `AUDIT_ACTIONS` contains `login_email_change` |
| T2 | exact lockstep pin (no silent add or drop) | `contract-pins`: `[...AUDIT_ACTIONS]` `toEqual` the 20-word list in order, with `login_email_change` last |
| T3 | no regression of existing words | T2 covers it: the 19 existing words keep their order and positions |
| T4 | the package stand-in matches the standard | integration: the stand-in `org.audit_log` action CHECK value set (parsed from `pg_get_constraintdef`) equals the sorted `AUDIT_ACTIONS` |
| T5 | the new word is admitted end to end | integration: insert an `org.audit_log` row with `action='login_email_change'` (via the stand-in writer, if its signature takes an action, or a direct insert) and it succeeds. An unknown word (`'login_email_changed'`) is rejected with `23514`. |
| T6 | the surface is unchanged | the existing `cr-org-contract-003-surface.test.ts`, unedited |

## 7. Cross-app intersection map (MANDATORY)

| Seam | Writer (owner) | Reader(s) | This change's role | Note |
|---|---|---|---|---|
| **S1 · the estate audit vocabulary** (`AUDIT_ACTIONS` / `AuditAction`) | **org-contract** (this change) | Org Admin (types its writer, pins the exact list) | Owns it; adds one word | DC, CRM, RMS and PH keep their own vocabularies and do not read it (section 5.2) |
| **S2 · the live `org.audit_log` action CHECK** | **Org Admin**, CR-ORGADMIN-023 migration (owner-applied) | Postgres enforces it; Org Admin's integration test diffs it against S1 | Describes it only; the package stand-in mirrors the target | Release this first, then CR-ORGADMIN-023 re-pins and migrates in one change |
| **S3 · the reader-facing label** "Sign-in email changed" | **Org Admin** (`entry.ts` `ACTION_LABELS`), CR-ORGADMIN-023 | the audit viewer's readers | Documents the wording in the JSDoc only | If omitted, the viewer would show the fallback "Login email change". CR-ORGADMIN-023 must add it. |
| **S4 · the package release** (merged sha + tag `v0.12.0`) | **org-contract** publishes | Org Admin (CR-ORGADMIN-023) re-pins; others may adopt at will | Owns it | Tag the **merged** sha only |

No other seam: no `org.*` object changes here, no screen, no design-kit change. **Cross-system change register:** none exists in this repo, so nothing is recorded here. XSYS-CONTRACT-003 is the request's own cross-system id, owned by CR-ORGADMIN-023, and this change is its package half.

## Rule sites

**Rule:** *which actions the estate history may record.*
- **Today:** 19 words. A sign-in email change has no word of its own.
- **After:** 20 words. `login_email_change` records an admin changing a person's sign-in email.

| Site | Action | Reason |
|---|---|---|
| `src/audit/standard.ts:28-88` `AUDIT_ACTIONS` | **change** | the rule's source of truth |
| `src/audit/standard.ts:89` `AuditAction` | **leave** | derived; widens automatically |
| `src/audit/app-writer.ts:28` | **leave** | typed on `AuditAction` |
| `src/index.ts:198,205`, `src/standards.ts:18,25` | **leave** | re-export by name |
| `tests/unit/contract-pins.test.ts:62-79` | **change** | lockstep pin |
| `tests/integration/setup.ts:99-108` (stand-in CHECK) | **change** | mirrors the CHECK CR-ORGADMIN-023 applies |
| `README.md` | **change** | release notes |
| Org Admin `tests/unit/audit-standard.test.ts:44-69`, `tests/integration/audit-actions.test.ts:84-86`, `src/lib/audit/entry.ts:117-142`, the org-admin action-CHECK migration | **leave** (not this repo) | CR-ORGADMIN-023 updates them when it re-pins |
| DC `src/lib/audit/types.ts:12`, `src/lib/audit-log/labels.ts:22`; CRM `lib/audit/types.ts:13`; RMS `src/lib/audit/standard.ts:23` | **leave** | each app's own log vocabulary, for its own log. Org Admin is the only emitter of this word. |

**Search terms used:** in this repo, `login_email_change|AUDIT_ACTIONS|invite_send|AuditAction\b|audit_log_export|login_issue|pg_get_constraintdef|label`. In consumers (searched per sub-folder, because a recursive search at `projects/` times out): `AuditAction\b|AUDIT_ACTIONS` in org-admin `src`+`tests`, DC `src`, CRM `lib`+`app`, RMS `src`, PH `src`; `org-contract/standards|org-contract/audit` in DC, RMS and org-admin `src`; `invite_send` in org-admin `src` (to find the label map). The build should re-run the DC, CRM and RMS searches over their `tests/` folders, which this session did not search.

## 8. Is this an epic? No.

It adds one word, updates two tests, adds one new test and bumps the version. No five milestones can be named. It is additive, with no coordinated multi-app migration: only Org Admin consumes the vocabulary, and it moves in its own change.

## 9. Steps (build session)

1. Append the word and its JSDoc. Update `contract-pins.test.ts` (T1–T3) and the stand-in CHECK, then add `audit-actions-standin.test.ts` (T4–T5). Run format, typecheck, unit and integration until green.
2. Bump to 0.12.0 and write the README release section. Re-run the full suite. Write `runs/change-06/` (evidence, test results as run, the section 5.2 caller re-check including the consumer `tests/` searches, and `technical-debt.md` carrying `ORG_CONTRACT_VERSION`), then hand the PR to the conductor. **Do not merge, tag or bump any pin.**

## 10. Open questions / chosen here, flagged for review

- **Owner (in brief):** confirm that `v0.12.0` is tagged on the merged commit after merge.
- **Chosen here:**
  - Version **0.12.0** (minor), as the request says. A widened exported union is a contract addition.
  - The word goes **last**, so every existing position stays stable.
  - The label lives only in the JSDoc and README. A package label map would be a new export and is out of scope.
  - The package stand-in CHECK gets the word **now**, describing the target that CR-ORGADMIN-023 applies. A new test pins the stand-in to `AUDIT_ACTIONS` so the two cannot drift silently again.
- **For CR-ORGADMIN-023 (not this change):** add `login_email_change: "Sign-in email changed"` to `ACTION_LABELS`; add the word to its exact-list unit pin; ship the CHECK migration recreated with the full 20-word superset; re-pin to the merged v0.12.0 sha.
- **Debt → `runs/change-06/technical-debt.md`:** `ORG_CONTRACT_VERSION` is still `"0.4.2"` (carried).
