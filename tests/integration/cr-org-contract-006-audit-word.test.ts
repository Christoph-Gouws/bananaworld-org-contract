/**
 * CR-ORG-CONTRACT-006 — the history word `login_email_change`, proven against a real Postgres.
 *
 * The package's stand-in `org.audit_log` (tests/integration/setup.ts) must carry the action
 * CHECK that CR-ORGADMIN-023 applies live: exactly AUDIT_ACTIONS, no more and no fewer. This is
 * the same guard Org Admin runs against the live database, so the stand-in cannot drift from
 * the standard silently again (TD-M001-001). Then the word is recorded end to end through the
 * package's own app-path writer, and a near-miss spelling is refused by the CHECK (23514).
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Client } from "pg";

import { AUDIT_ACTIONS, beginAppAudit, SYSTEM_ACTOR_ID, writeAppAudit } from "../../src/index";
import { auditRows, connect, resetOrgSchema, seedPerson, testDatabaseUrl } from "./setup";

const RUN = testDatabaseUrl() ? describe : describe.skip;

const WORD = "login_email_change";

/** The value set of the CHECK constraint(s) on `org.audit_log.action`, read from the catalog. */
async function actionCheckWords(db: Client): Promise<string[]> {
  const { rows } = await db.query(
    `select pg_get_constraintdef(c.oid) as def
       from pg_constraint c
       join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
      where c.conrelid = 'org.audit_log'::regclass
        and c.contype = 'c'
        and a.attname = 'action'`,
  );
  expect(rows).toHaveLength(1);
  const def = String(rows[0].def);
  return [...def.matchAll(/'([^']*)'/g)].map((m) => m[1] ?? "");
}

/** Insert one row straight into the stand-in table (bypassing every package helper). */
async function insertAction(db: Client, action: string): Promise<void> {
  await db.query(
    `insert into org.audit_log (actor_person_id, app_code, action, entity)
     values ($1::uuid, 'org', $2, 'person')`,
    [SYSTEM_ACTOR_ID, action],
  );
}

RUN("CR-ORG-CONTRACT-006 — login_email_change on org.audit_log (real Postgres)", () => {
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

  it("T4 the stand-in action CHECK admits exactly AUDIT_ACTIONS (no more, no fewer)", async () => {
    const words = await actionCheckWords(db);
    expect(words).toHaveLength(new Set(words).size);
    expect([...words].sort()).toEqual([...AUDIT_ACTIONS].sort());
    expect(words).toContain(WORD);
  });

  it("T5 the package's app-path writer records a login_email_change entry", async () => {
    const { personId } = await seedPerson(db, { fullName: "Email Changed", email: "a@x.test" });
    await db.query("begin");
    try {
      await beginAppAudit(db);
      await writeAppAudit(db, {
        actor: SYSTEM_ACTOR_ID,
        appCode: "org",
        action: "login_email_change",
        entity: "person",
        entityId: personId,
        after: { changed: true },
        outcome: "success",
        denyLayer: null,
      });
      await db.query("commit");
    } catch (error) {
      await db.query("rollback");
      throw error;
    }
    const rows = await auditRows(db, WORD);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.app_code).toBe("org");
    expect(rows[0]!.entity).toBe("person");
    expect(rows[0]!.entity_id).toBe(personId);
    expect(rows[0]!.outcome).toBe("success");
    expect(rows[0]!.deny_layer).toBeNull();
  });

  it("T5 every word in AUDIT_ACTIONS (all 20) is admitted by the stand-in CHECK", async () => {
    for (const action of AUDIT_ACTIONS) {
      await insertAction(db, action);
    }
    const { rows } = await db.query(`select count(*)::int as n from org.audit_log`);
    expect(rows[0].n).toBe(AUDIT_ACTIONS.length);
    expect((await auditRows(db, WORD)).length).toBe(1);
  });

  it("T5 a near-miss word ('login_email_changed') is refused by the CHECK with 23514", async () => {
    const refused = insertAction(db, "login_email_changed");
    await expect(refused).rejects.toMatchObject({ code: "23514" });
    expect(await auditRows(db)).toHaveLength(0);
  });
});
