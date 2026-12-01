# Implementation summary — CR-ORG-CONTRACT-005

**Premise check (build, fresh `main`):** still `9f7ce64` = `origin/main`. Every plan citation in §0–§4 matched the code. Three sites moved or were missed, and I handled them under the approved rule (see `known-issues.md`). The approved approach still holds, so the build carried on.

Built on `change/cr-org-contract-005`, package v0.11.0, additive, no SQL migration:
- Each person read asks `has_column_privilege(current_user, 'org.person', 'email', 'SELECT')` on its own connection, per call, and runs the statement its role can run. Visible roles get today's statement text.
- Narrowed roles: `email: null` on the id, batch, auth-id and login reads; `findPersonByEmail` and `findActivePersonByEmail` throw `PersonEmailNotVisibleError`; `listPersons` searches name only.
- `resolveOpenStationSession` returns `email: null` on a narrowed role.
- `access-status` uses two new email-free reads (`findPersonByIdNoEmail`, `findPersonsByIdsNoEmail`), so its output and query count are unchanged.
- `person-read.ts` split: the directory picker moved to `person-picker.ts`, with `UUID_RE` and `escapeLike` in `person-shared.ts`. The `./person-read` subpath re-exports every picker name.
- Tests: unit 104/104, integration 79/79 (the 13 new integration tests use a real narrowed role).

Not done, by design: no consumer pin bump; no tag or push of `v0.11.0` (the owner's post-merge step); no screen; no `org.*` change; `ORG_CONTRACT_VERSION` left at 0.4.2 (debt).
