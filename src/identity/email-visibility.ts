/**
 * Whether the CURRENT database role may read `org.person.email` (CR-ORG-CONTRACT-005, the
 * companion of CR-ORGADMIN-014's narrowed column grant). Postgres checks column privileges
 * when it PARSES a statement, so a SELECT that names `email` fails outright for a role
 * without that privilege. Every person read therefore asks first, then picks the statement
 * its role can run.
 *
 * Internal to the package (not a subpath export): the person reads and the station-session
 * attribution read both use it. Pure probe — it never grants and never `SET ROLE`s.
 */

import type { Queryable } from "../queryable";

const EMAIL_VISIBLE_SQL =
  "select has_column_privilege(current_user, 'org.person', 'email', 'SELECT') as email_visible";

/** Thrown by the by-email reads when the current role may not read `org.person.email`.
 *  Deliberately NOT a null: a null would read as "no such person" and deny a sign-in for the
 *  wrong reason. The message carries no email value (never echo the looked-up address). */
export class PersonEmailNotVisibleError extends Error {
  constructor() {
    super("org.person.email is not readable by the current database role (narrowed login)");
    this.name = "PersonEmailNotVisibleError";
  }
}

/** Asked fresh on EVERY call, on the connection the caller passed — never cached: the role
 *  differs per pooled transaction (`SET LOCAL ROLE`). Only an explicit `false` narrows, so any
 *  other answer (no row, an odd fake) keeps today's statement; the worst case is today's loud
 *  permission error, never a silent blank. `current_user` (not `session_user`) is the role the
 *  next statement's privilege check uses. Costs one catalog-only round trip, no table access. */
export async function emailVisible(db: Queryable): Promise<boolean> {
  const { rows } = await db.query(EMAIL_VISIBLE_SQL);
  return rows[0]?.email_visible !== false;
}
