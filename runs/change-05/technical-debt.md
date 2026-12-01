# Technical debt — CR-ORG-CONTRACT-005

- `ORG_CONTRACT_VERSION` in `src/index.ts` is still `"0.4.2"` while `package.json` is 0.11.0. Changing an exported constant's value is not additive, so it stays. Carried from `runs/change-02/technical-debt.md` and `runs/change-04/technical-debt.md`. Needs its own coordinated decision.
- `findPersonByLogin` on a narrowed role still fails with Postgres `42501`, because `login` is withheld by CR-ORGADMIN-014 too. It has no caller in any consumer (org-admin E10-M02 record), so it was left as is and pinned by test T8. If it ever gets a caller, it needs the same named-error treatment as the by-email reads.
