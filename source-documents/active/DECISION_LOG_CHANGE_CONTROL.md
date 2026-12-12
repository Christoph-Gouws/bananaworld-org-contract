# Decision log — change control (bananaworld-org-contract)

## CHANGE/DECISION — CR-ORG-CONTRACT-006 (2026-12-12)

- **Asked:** add the history word `login_email_change` to the estate audit standard (label for consumers: "Sign-in email changed") so Org Admin's CR-ORGADMIN-023 can record a sign-in email change. Prerequisite for CR-ORGADMIN-023 (XSYS-CONTRACT-003); its integration test needs the live `org.audit_log` CHECK to equal the package's `AUDIT_ACTIONS`. Release the next minor.
- **Decided at the plan gate:** owner approved the plan ("plan APPROVED — ship on-green"). Word appended LAST to `AUDIT_ACTIONS` (20 words); label carried in the JSDoc and README, not a new export; stand-in CHECK updated to match; release 0.12.0. The `v0.12.0` tag goes on the MERGED main commit, owner's call, after merge.
- **Layout:** n/a (not UI-bearing). **Ship mode:** on-green.
- **Clarify questions/answers:** none recorded in the owner responses.
- **Not in scope:** the change-email feature and screen; the Org Admin label and live CHECK migration (CR-ORGADMIN-023); any consumer pin bump; any `org.*` schema change; `ORG_CONTRACT_VERSION`.
- **Debt:** `ORG_CONTRACT_VERSION` still `"0.4.2"` (runs/change-06/technical-debt.md).

## CHANGE/DECISION — CR-ORG-CONTRACT-003 (2026-12-12)

- **Asked:** monthly clean-up review (CLEANUP-ORG-CONTRACT-2026-11). Pick the single most valuable clean-up in this package from the scan and plan it. The scan found no duplicated helper or hotspot; the plan chose by hand.
- **Decided at the plan gate:** owner approved the plan ("plan APPROVED — ship on-green"). Chosen tidy-up: the one "valid, de-duplicated person-id list" rule, written once as `validUuids` and used by every people read; the twin by-id reads merged privately. Behaviour-preserving; no export, SQL or `org.*` change. Version 0.11.1 (patch), `ORG_CONTRACT_VERSION` left at `"0.4.2"`.
- **Options put to the owner (brief):** (1) the id-list rule (recommended, chosen); (2) the `listPersons` vs paged-read handling of a garbled page size (not chosen); (3) the `ORG_CONTRACT_VERSION` drift (not chosen, not additive). Separately, the four lookups that do not skip malformed ids (station list, company/farm/truck/site names, PIN status) are left alone as recommended, pending a separate change.
- **Layout:** n/a (not UI-bearing). **Ship mode:** on-green.
- **Clarify questions/answers:** none recorded in the owner responses.
- **Not in scope:** any `org.*` schema change; any consumer pin bump; the version-number fix; any change an app can see.
- **Debt:** `ORG_CONTRACT_VERSION` drift; `listPersons` NaN limit; the four non-conforming lookups (runs/change-03/technical-debt.md).

## CHANGE/DECISION — CR-ORG-CONTRACT-005 (2026-12-01)

- **Asked:** person reads stop asking for email on a narrowed login (XSYS-CONTRACT-002; companion of CR-ORGADMIN-014, which narrows who may read `org.person.email`). Required: `find*` reads return `email: null` when the role lacks the column privilege; by-email reads throw `PersonEmailNotVisibleError` (never a silent null); `listPersons` on a narrowed role searches by name only; `pagePersonsByIds` unchanged; contract tests against a real narrowed role.
- **Decided at the plan gate:** owner approved 2026-12-01 ("approve CR-ORG-CONTRACT-005", including tagging `v0.11.0` on the merged commit after merge). Plan APPROVED — ship on-green. Owner ruling carried from CR-ORGADMIN-014: the Packhouse picker is names only. This release ships first; CR-ORGADMIN-014's migration goes to production only after v0.11.0 and the Packhouse and DC pins are live. Version 0.11.0, additive, no SQL.
- **Layout:** n/a (not UI-bearing). **Ship mode:** on-green.
- **Clarify questions/answers:** none recorded in the owner responses.
- **Build choices (not owner decisions):** the probe is fail-safe to today's statement and is asked per call; `resolveOpenStationSession` returns `email: null` on a narrowed role (the plan missed it; the approved rule applied); `access-status` uses two new email-free subpath reads, `findPersonByIdNoEmail` and `findPersonsByIdsNoEmail`, to keep its two-query contract (the plan missed that test); the picker moved to `person-picker.ts` to keep `person-read.ts` under the file-size limit, with the subpath surface unchanged.
- **Not in scope:** any `org.*` schema change; any consumer pin bump; the Packhouse picker screen (XSYS-PH-005); actually hiding emails (CR-ORGADMIN-014).
- **Debt:** `ORG_CONTRACT_VERSION` constant drift; `findPersonByLogin` on a narrowed role (runs/change-05/technical-debt.md).

## CHANGE/DECISION — CR-ORG-CONTRACT-004 (2026-11-23)

- **Asked:** a paged, id-limited people read for the packhouse People list at estate scale (needed by CR-BANANAWORLD-PH-005; spec from that plan §3). `pagePersonsByIds` returns one page of only the ids the caller names, with total, name search and a focus page.
- **Decided at the plan gate:** plan APPROVED — ship on-green. Additive read-only export beside `findPersonsByIds`; no SQL migration; version 0.10.0. The tag `v0.10.0` goes on the MERGED main sha after merge (never a branch sha); no consumer pin is bumped here.
- **Layout:** n/a (not UI-bearing). **Ship mode:** on-green.
- **Clarify questions/answers:** none recorded.
- **Not in scope:** any org.* schema change; any consumer pin bump; the packhouse People screen (CR-BANANAWORLD-PH-005).
- **Debt:** `ORG_CONTRACT_VERSION` constant drift (runs/change-04/technical-debt.md).

## CHANGE/DECISION — CR-ORG-CONTRACT-002 (2026-10-11)

- **Asked:** device-key signed offline capture and the confined drain session (bananaworld-ph plan id API-CHG-011 part b; TA-OFF-008, STI-DEV-005, API-OFF-001; DLC-DEC-044). A registered floor device signs each queued action; the server replays a drained action under a drain session that can act only as the person who captured it, within the server-recorded grace window. PIN enrolment is out (DLC-DEC-047).
- **Decided at the plan gate:** plan APPROVED — ship on-green. This package holds the shared rules and the credential only; the device list, per-token record and drain endpoint stay with the packhouse. Grace window capped at 90 minutes after the server-recorded expiry; drain session at most 300 s; the drain secret must differ from every other token key. Version 0.9.0, additive, no SQL.
- **Layout:** n/a (not UI-bearing). **Ship mode:** on-green.
- **Clarify questions/answers:** none recorded.
- **Not in scope:** any org.* schema change; any consumer pin bump; the packhouse's drain endpoint and token record (its EPIC-002); the end-to-end staging run (recorded against this change after that).
- **Debt:** `ORG_CONTRACT_VERSION` constant drift (runs/change-02/technical-debt.md).

## CHANGE/DECISION — CR-ORG-CONTRACT-001 (2026-10-09)

- **Asked:** register app code `ph` (Packhouse) in the shared contract, for bananaworld-ph plan id API-CHG-011 part a (DLC-DEC-044), as a new pinned commit the packhouse can consume. No behaviour change for existing consumers.
- **Decided at the plan gate:** plan APPROVED — ship on-green. `ph` joins `APP_CODES`, `AUDIT_APP_CODES` (needed for type and lockstep) and `MASTER_READ_SCOPE` with `["legal_entity","site"]` (same as `mv`). The contract carries no site-type set, so `packhouse` as a site type is Org Admin's part a. Version 0.8.1.
- **Layout:** n/a (not UI-bearing). **Ship mode:** on-green.
- **Clarify questions/answers:** none recorded.
- **Not in scope:** any org.* schema change (Org Admin's owner-applied migration); any consumer pin bump.
- **Debt:** `ORG_CONTRACT_VERSION` constant drift (runs/change-01/output/technical-debt.md).
