# Defect log — CR-ORG-CONTRACT-005

Defects found by the build's own runs and reviews, all fixed in this change before push. No open defects.

| # | Found by | Defect | Fix | Status |
|---|---|---|---|---|
| 1 | unit suite | `station-attribution` issued the probe before resolving the table names, so the "fails loud when unconfigured" test saw a query where it expects none | table names resolved first, then the probe | Fixed |
| 2 | integration suite | `access-status` batch read became three queries; its test pins two (N+1 guard) | access-status uses the new email-free reads (no probe); outputs unchanged | Fixed |
| 3 | unit suite | my scripted fake returned the email regardless of the SELECT text | fake now mirrors Postgres (email null when the statement withholds it) | Fixed (test fault) |
| 4 | integration suite | two tests imported the auth-id reads from the root barrel; they live on the `./person-read` subpath | import path corrected | Fixed (test fault) |
| 5 | quality sensor RC-05 | `person-read.ts` at 363 lines (baseline 287; limit 300) | picker moved to `src/identity/person-picker.ts`, shared helpers to `person-shared.ts`; `person-read` re-exports the picker names, so the surface is unchanged. Now 267 lines | Fixed |
| 6 | self-review | README bullet listed `findPersonByLogin` as returning `email: null` and then said it fails | bullet corrected | Fixed |
