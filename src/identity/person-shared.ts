/**
 * Helpers shared by the person-read modules (person-read, person-picker). Internal to the
 * package: not a subpath export. Split out of person-read.ts (CR-ORG-CONTRACT-005) so the picker
 * could live in its own module without a circular import.
 */

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The one rule for a list of person ids passed to a read: keep the well-formed uuids, drop exact
 *  repeats, keep the first-seen order. Malformed ids are skipped, never an error. (CR-ORG-CONTRACT-003:
 *  this was hand-written in each people read.) */
export function validUuids(ids: readonly string[]): string[] {
  return [...new Set(ids.filter((id) => UUID_RE.test(id)))];
}

/** Escape LIKE metacharacters so a user's raw search term is matched literally. */
export function escapeLike(term: string): string {
  return term.replace(/[\\%_]/g, (c) => `\\${c}`);
}
