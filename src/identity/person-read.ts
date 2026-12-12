/**
 * The single low-level read of a central person's identity from `org.person`
 * (DB-DATA-003, OD-001/OD-005 — one shared record, ONE place that reads it, estate-wide
 * from EPIC-008-M005).
 *
 * Before extraction this SELECT was hand-mirrored in DC (`resolveCentralIdentityByEmail`,
 * `findCentralPersonByEmail`), CRM (the same pair) and RMS (`findPersonById`) — four
 * spellings of one read. It returns identity ONLY — never a role or permission (OD-003):
 * an app resolves WHO a person is centrally, and WHAT they may do from its own grants.
 *
 * Server-side: pass any pg connection (Pool, Pool client or a test Client).
 *
 * Narrowed logins (v0.11.0, CR-ORG-CONTRACT-005): a role WITHOUT the `org.person.email`
 * privilege (CR-ORGADMIN-014) no longer fails. Each read asks, on its own connection, whether
 * its role may read email: if so it runs today's statement unchanged; if not, `email` is null,
 * the picker searches by name only, and the by-email reads throw {@link PersonEmailNotVisibleError}.
 */

import type { Queryable } from "../queryable";
import { PAGE_PERSONS_SQL } from "./page-persons-sql";
import { emailVisible, PersonEmailNotVisibleError } from "./email-visibility";
import { escapeLike, UUID_RE, validUuids } from "./person-shared";

export { PersonEmailNotVisibleError } from "./email-visibility";
// The directory picker lives in person-picker.ts; re-exported here so this subpath is unchanged.
export {
  listPersons,
  LIST_PERSONS_MIN_QUERY,
  LIST_PERSONS_DEFAULT_LIMIT,
  LIST_PERSONS_MAX_LIMIT,
  type PersonSummary,
  type ListPersonsOptions,
} from "./person-picker";

/** A central person's canonical identity (no permissions — OD-003). `authUserId` (v0.3.1,
 *  EPIC-008-M006): the person's ONE estate browser login — the shared Supabase Auth user id
 *  (org.person.auth_user_id, org-admin migration #22). One person, one login (OD-004); the
 *  mapping previously lived only in DC's public.app_user (retired at M006). Null for a
 *  person with no browser login (e.g. PIN-only floor staff). */
export interface CentralPerson {
  personId: string;
  fullName: string;
  legalEntityId: string;
  status: string;
  email: string | null;
  authUserId: string | null;
}

const SELECT =
  "select id::text as id, full_name, home_legal_entity_id::text as legal_entity_id, " +
  "status, email, auth_user_id::text as auth_user_id from org.person";

/** The same read with `email` withheld, for a role that may not read the column. `null::text`
 *  keeps the row shape identical to {@link SELECT}. */
const SELECT_NO_EMAIL =
  "select id::text as id, full_name, home_legal_entity_id::text as legal_entity_id, " +
  "status, null::text as email, auth_user_id::text as auth_user_id from org.person";

/** The person SELECT this role may run. Asked per call — never cached (see emailVisible). */
async function personSelect(db: Queryable): Promise<string> {
  return (await emailVisible(db)) ? SELECT : SELECT_NO_EMAIL;
}

function toPerson(row: Record<string, unknown>): CentralPerson {
  return {
    personId: row.id as string,
    fullName: row.full_name as string,
    legalEntityId: row.legal_entity_id as string,
    status: row.status as string,
    email: (row.email as string | null) ?? null,
    authUserId: (row.auth_user_id as string | null) ?? null,
  };
}

/** One person by canonical id, read with the statement `select` returns. A malformed uuid is a
 *  clean null with NO database call: `select` is not asked, so no email probe either. */
async function readPersonById(
  db: Queryable,
  id: string,
  select: () => Promise<string> | string,
): Promise<CentralPerson | null> {
  if (!UUID_RE.test(id)) return null;
  const sql = await select();
  const { rows } = await db.query(`${sql} where id = $1`, [id]);
  const row = rows[0];
  return row ? toPerson(row) : null;
}

/** Many people by canonical id, read with the statement `select` returns, in ONE query. Malformed
 *  ids are skipped; an empty id list makes no database call (`select` is not asked either). */
async function readPersonsByIds(
  db: Queryable,
  ids: readonly string[],
  select: () => Promise<string> | string,
): Promise<Map<string, CentralPerson>> {
  const valid = validUuids(ids);
  const out = new Map<string, CentralPerson>();
  if (valid.length === 0) return out;
  const sql = await select();
  const { rows } = await db.query(`${sql} where id = any($1::uuid[])`, [valid]);
  for (const row of rows) {
    const person = toPerson(row);
    out.set(person.personId, person);
  }
  return out;
}

/** Resolve by canonical id. A malformed uuid is a clean null (never a DB error). */
export async function findPersonById(db: Queryable, id: string): Promise<CentralPerson | null> {
  return readPersonById(db, id, () => personSelect(db));
}

/** Batch-resolve people by canonical id — one query, so a caller rendering a LIST of people
 *  never fans out into N reads. Malformed ids are skipped; the Map holds only resolved ids.
 *  (v0.8.0 — added alongside {@link module:identity/access-status}, whose batch form needs it.) */
export async function findPersonsByIds(
  db: Queryable,
  ids: readonly string[],
): Promise<Map<string, CentralPerson>> {
  return readPersonsByIds(db, ids, () => personSelect(db));
}

/** Resolve by email login (case-folded — emails are stored lowercase, DB-CON-006).
 *  On a role that may not read `org.person.email` (narrowed login, v0.11.0) this THROWS
 *  {@link PersonEmailNotVisibleError} before any read: a null would read as "no such person". */
export async function findPersonByEmail(
  db: Queryable,
  email: string,
): Promise<CentralPerson | null> {
  if (!(await emailVisible(db))) throw new PersonEmailNotVisibleError();
  const { rows } = await db.query(`${SELECT} where email = $1`, [email.toLowerCase()]);
  const row = rows[0];
  return row ? toPerson(row) : null;
}

/** Resolve by the optional non-email login handle. */
export async function findPersonByLogin(
  db: Queryable,
  login: string,
): Promise<CentralPerson | null> {
  const { rows } = await db.query(`${await personSelect(db)} where login = $1`, [login]);
  const row = rows[0];
  return row ? toPerson(row) : null;
}

/** Resolve by email, but only an ACTIVE person — used by a console/app sign-in so a
 *  retired identity cannot get in even with a valid estate session. Inherits
 *  {@link findPersonByEmail}'s throw on a narrowed login (it never returns a silent null). */
export async function findActivePersonByEmail(
  db: Queryable,
  email: string,
): Promise<CentralPerson | null> {
  const person = await findPersonByEmail(db, email);
  return person && person.status === "active" ? person : null;
}

/** Resolve by the estate browser login (the shared Supabase Auth user id) — v0.3.1,
 *  EPIC-008-M006. The rename-safe, email-independent resolution every app uses once DC's
 *  public.app_user mapping is retired. A malformed uuid is a clean null. */
export async function findPersonByAuthId(
  db: Queryable,
  authUserId: string,
): Promise<CentralPerson | null> {
  if (!UUID_RE.test(authUserId)) return null;
  const { rows } = await db.query(`${await personSelect(db)} where auth_user_id = $1`, [
    authUserId,
  ]);
  const row = rows[0];
  return row ? toPerson(row) : null;
}

/** Batch-resolve people by auth user id — one query serving list-display joins
 *  (assignee/owner names) that used to LEFT JOIN public.app_user. Malformed ids are
 *  skipped; the Map holds only resolved ids. */
export async function findPersonsByAuthIds(
  db: Queryable,
  authUserIds: readonly string[],
): Promise<Map<string, CentralPerson>> {
  const valid = validUuids(authUserIds);
  const out = new Map<string, CentralPerson>();
  if (valid.length === 0) return out;
  const { rows } = await db.query(
    `${await personSelect(db)} where auth_user_id = any($1::uuid[])`,
    [valid],
  );
  for (const row of rows) {
    const person = toPerson(row);
    if (person.authUserId) out.set(person.authUserId, person);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Email-free reads (CR-ORG-CONTRACT-005) for a caller that never uses email (access-status).
// The statement is the same on every role, so these issue NO probe: one query, as before. Their
// rows equal the email-probing reads' rows with `email: null`.
// ---------------------------------------------------------------------------

/** Resolve by canonical id, email-free. A malformed uuid is a clean null (no DB call). */
export async function findPersonByIdNoEmail(
  db: Queryable,
  id: string,
): Promise<CentralPerson | null> {
  return readPersonById(db, id, () => SELECT_NO_EMAIL);
}

/** Batch-resolve people by canonical id, email-free. Malformed ids are skipped. */
export async function findPersonsByIdsNoEmail(
  db: Queryable,
  ids: readonly string[],
): Promise<Map<string, CentralPerson>> {
  return readPersonsByIds(db, ids, () => SELECT_NO_EMAIL);
}

// ---------------------------------------------------------------------------
// The PAGED, ID-LIMITED people read (v0.10.0, CR-ORG-CONTRACT-004 — for the packhouse People
// list at estate scale). The caller NAMES the ids (its own grant / membership set); the row
// source is that list, with org.person only LEFT-joined, so the read can never list anyone the
// caller did not name — it cannot enumerate the estate directory (same least-privilege line as
// listPersons, EPIC-008-M007 §D). Read-only, identity only, no email (least data).
// ---------------------------------------------------------------------------

/** Hard ceiling on one page (the design kit's largest page size). */
export const PAGE_PERSONS_MAX_LIMIT = 200;

export interface PagePersonsOptions {
  /** The caller's own ids. Malformed ids are skipped, duplicates removed. */
  ids: readonly string[];
  /** Optional "name contains", any case, matched literally (`%` `_` `\` are not wildcards). */
  nameContains?: string;
  /** Page size, clamped to [1, {@link PAGE_PERSONS_MAX_LIMIT}]. */
  limit: number;
  /** Whole number >= 0. When given it wins over `focusId`. */
  offset?: number;
  /** Used only when `offset` is not given: the page holding this id (first page if absent). */
  focusId?: string;
}

/** One listed person. `fullName`/`status` are null when the id has no central record. */
export interface PagedPerson {
  personId: string;
  fullName: string | null;
  status: string | null;
  authUserId: string | null;
}

export interface PersonPage {
  rows: PagedPerson[];
  /** Ids matching `nameContains` — never the estate. */
  total: number;
  /** The offset actually used (clamped to the last page). */
  offset: number;
}

/** One page of the caller's own people, ordered `lower(coalesce(full_name, id::text)), id`.
 *  Any status; an id with no central record is kept (null name/status) so the caller's count
 *  never silently shrinks. One statement, always one answer row. */
export async function pagePersonsByIds(
  db: Queryable,
  opts: PagePersonsOptions,
): Promise<PersonPage> {
  const ids = validUuids(opts.ids);
  if (ids.length === 0) return { rows: [], total: 0, offset: 0 };

  const rawLimit = Math.trunc(opts.limit);
  const limit = Math.min(
    Math.max(Number.isNaN(rawLimit) ? 1 : rawLimit, 1),
    PAGE_PERSONS_MAX_LIMIT,
  );
  let offset: number | null = null;
  if (opts.offset !== undefined && opts.offset !== null) {
    const o = Math.trunc(opts.offset);
    offset = Number.isNaN(o) || o < 0 ? 0 : Math.min(o, Number.MAX_SAFE_INTEGER);
  }
  const focus = opts.focusId && UUID_RE.test(opts.focusId) ? opts.focusId : null;
  const term = opts.nameContains?.trim();
  const pattern = term ? escapeLike(term) : null;

  const { rows } = await db.query(PAGE_PERSONS_SQL, [ids, pattern, limit, offset, focus]);
  const row = rows[0]!;
  return {
    rows: (row.rows as PagedPerson[] | null) ?? [],
    total: row.total as number,
    offset: row.offset as number,
  };
}
