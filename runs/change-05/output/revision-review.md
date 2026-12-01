# Revision review — CR-ORG-CONTRACT-005 (Stage 05)

**Reviewed:** the nine code and test files in `changed-files.md`: the probe and the narrowed reads (`src/identity/person-read.ts`, `email-visibility.ts`), the split picker and shared helpers (`person-picker.ts`, `person-shared.ts`), the two access-status and station-attribution call sites, the barrel line, and the three test files. Also the README release notes and the plan addendum.

**Simplified:**
- `person-read.ts` was 363 lines and blocked the file-size sensor. I split the picker out by responsibility (directory search vs identity resolution), not by trimming comments or whitespace. It is now 267 lines.
- `UUID_RE` and `escapeLike` now live in one shared module. Before, the picker would have needed a copy of each.
- The per-call probe lives in one helper (`emailVisible`). Every reader uses it; none re-derives the rule.
- `access-status` now calls the email-free reads it actually needs. That drops the probe it would otherwise pay for, and keeps its statement count.

**Considered and rejected:**
- Caching the probe result per client. Rejected: `SET LOCAL ROLE` changes the role per transaction, so a cached answer could be wrong. Pinned by test T6.
- Catch-and-retry on `42501`. Rejected: it aborts the caller's transaction, and PH and DC run their reads inside `SET LOCAL ROLE` transactions.
- Returning `null` from `findPersonByEmail` on a narrowed role. Rejected: it reads as "no such person" and denies a sign-in for the wrong reason. The approved named error is kept.
- Making `resolveOpenStationSession` throw on a narrowed role. Rejected: the approved rule says reads return `email: null`, and attribution already falls back to the authorised actor when there is no email. A throw would break a fail-open path.
- Exporting the probe from the `./person-read` subpath. Rejected: it would widen a public surface for an internal helper. It lives in an internal module instead.
- Adding an index or changing the picker's SQL shape. Rejected: no `org.*` change is in scope, and the visible-role text must stay byte-identical.
