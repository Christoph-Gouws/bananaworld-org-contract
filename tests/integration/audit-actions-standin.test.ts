/**
 * CR-ORG-CONTRACT-006 — the package's stand-in `org.audit_log` action CHECK must admit exactly
 * AUDIT_ACTIONS, no more and no fewer. This is the guard Org Admin runs against the live
 * database (TD-M001-001), applied here to the stand-in so it cannot drift from the standard.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Client } from "pg";

import { AUDIT_ACTIONS, SYSTEM_ACTOR_ID } from "../../src/index";
import { connect, resetOrgSchema, testDatabaseUrl } from "./setup";

const RUN = testDatabaseUrl() ? describe : describe.skip;

/** The words in the CHECK constraint on `org.audit_log.action`, read from the catalog. */
async function readActionCheckWords(db: Client): Promise<string[]> {
  const { rows } = await db.query(
    `select pg_get_constraintdef(c.oid) as def
       from pg_constraint c
       join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
      where c.conrelid = 'org.audit_log'::regclass
        and c.contype = 'c'
        and a.attname = 'action'`,
  );
  expect(rows).toHaveLength(1);
  return [...String(rows[0].def).matchAll(/'([^']*)'/g)].map((match) => match[1] ?? "");
}

RUN("audit actions stand-in — org.audit_log action CHECK equals AUDIT_ACTIONS", () => {
  let db: Client;

  beforeAll(async () => {
    db = await connect();
  });

  beforeEach(async () => {
    await resetOrgSchema(db);
  });

  afterAll(async () => {
    await db.end();
  });

  it("the CHECK value set equals AUDIT_ACTIONS exactly (sorted, no duplicates)", async () => {
    const words = await readActionCheckWords(db);
    expect(new Set(words).size).toBe(words.length);
    expect([...words].sort()).toEqual([...AUDIT_ACTIONS].sort());
  });

  it("a row carrying login_email_change is admitted by the CHECK", async () => {
    await db.query(
      `insert into org.audit_log (actor_person_id, app_code, action, entity)
       values ($1::uuid, 'org', 'login_email_change', 'person')`,
      [SYSTEM_ACTOR_ID],
    );
    const { rows } = await db.query(
      `select count(*)::int as n from org.audit_log where action = 'login_email_change'`,
    );
    expect(rows[0].n).toBe(1);
  });
});
