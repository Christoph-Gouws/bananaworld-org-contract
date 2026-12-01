/**
 * CR-ORG-CONTRACT-005 — the person reads on a NARROWED login, proven against a real Postgres.
 *
 * The narrowed role carries exactly the column grant CR-ORGADMIN-014 will apply to
 * `authenticated` / `estate_consumer`: `select (id, full_name, status, auth_user_id,
 * home_legal_entity_id)` and no `email`. Each narrowed call runs inside
 * `begin; set local role …; …; rollback`, the way PH and DC run their reads.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Client } from "pg";

import {
  findActivePersonByEmail,
  findPersonByEmail,
  findPersonById,
  findPersonByLogin,
  findPersonsByIds,
  listPersons,
  pagePersonsByIds,
  PersonEmailNotVisibleError,
} from "../../src/index";
// The auth-id reads stay on the "./person-read" subpath (not on the root barrel).
import { findPersonByAuthId, findPersonsByAuthIds } from "../../src/identity/person-read";
import { connect, resetOrgSchema, seedPerson, testDatabaseUrl } from "./setup";

const RUN = testDatabaseUrl() ? describe : describe.skip;

const NARROWED = "org_contract_narrowed";
const MEMBER = "org_contract_member";
const READER = "org_contract_reader";

/** Roles are cluster-wide and survive the schema drop; their grants do not. Re-apply both. */
async function ensureRoles(db: Client): Promise<void> {
  await db.query(`
    do $$ begin
      if not exists (select 1 from pg_roles where rolname = '${NARROWED}') then
        create role ${NARROWED} nologin;
      end if;
      if not exists (select 1 from pg_roles where rolname = '${MEMBER}') then
        create role ${MEMBER} nologin;
      end if;
      if not exists (select 1 from pg_roles where rolname = '${READER}') then
        create role ${READER} nologin;
      end if;
    end $$;
  `);
  await db.query(`grant usage on schema org to ${NARROWED}, ${MEMBER}, ${READER}`);
  // The exact CR-ORGADMIN-014 column set: NO email.
  await db.query(
    `grant select (id, full_name, status, auth_user_id, home_legal_entity_id) on org.person to ${NARROWED}`,
  );
  // A role that holds table-level SELECT, and a member of it that has no direct grant.
  await db.query(`grant select on org.person to ${READER}`);
  await db.query(`grant ${READER} to ${MEMBER}`);
}

/** Run `fn` as `role` inside a transaction that is always rolled back. */
async function asRole<T>(db: Client, role: string, fn: () => Promise<T>): Promise<T> {
  await db.query("begin");
  try {
    await db.query(`set local role ${role}`);
    return await fn();
  } finally {
    await db.query("rollback");
  }
}

RUN("CR-ORG-CONTRACT-005 — person reads on a narrowed login (real Postgres)", () => {
  let db: Client;

  beforeAll(async () => {
    db = await connect();
  });
  afterAll(async () => {
    await db?.end();
  });

  beforeEach(async () => {
    await resetOrgSchema(db);
    await ensureRoles(db);
  });

  it("T0 — the harness is really narrowed: email is refused, the other columns are not", async () => {
    const { personId } = await seedPerson(db, { fullName: "Ada", email: "ada@test.local" });
    await asRole(db, NARROWED, async () => {
      await db.query("savepoint probe_email");
      await expect(db.query("select email from org.person")).rejects.toMatchObject({
        code: "42501",
      });
      await db.query("rollback to savepoint probe_email");
      const ok = await db.query("select id, full_name from org.person where id = $1", [personId]);
      expect(ok.rows).toHaveLength(1);
    });
  });

  it("T1 — visible role: the id and auth-id reads return the seeded email (today's behaviour)", async () => {
    const { personId } = await seedPerson(db, { fullName: "Ada", email: "ada@test.local" });
    await db.query("update org.person set auth_user_id = $1 where id = $2", [
      "11111111-1111-1111-1111-111111111111",
      personId,
    ]);
    expect((await findPersonById(db, personId))!.email).toBe("ada@test.local");
    expect((await findPersonsByIds(db, [personId])).get(personId)!.email).toBe("ada@test.local");
    expect((await findPersonByAuthId(db, "11111111-1111-1111-1111-111111111111"))!.email).toBe(
      "ada@test.local",
    );
    expect(
      (await findPersonsByAuthIds(db, ["11111111-1111-1111-1111-111111111111"])).get(
        "11111111-1111-1111-1111-111111111111",
      )!.email,
    ).toBe("ada@test.local");
  });

  it("T2 — narrowed role: the same four reads return the same person with email null", async () => {
    const { personId } = await seedPerson(db, { fullName: "Ada", email: "ada@test.local" });
    await db.query("update org.person set auth_user_id = $1 where id = $2", [
      "11111111-1111-1111-1111-111111111111",
      personId,
    ]);
    const visible = await findPersonById(db, personId);
    const authId = "11111111-1111-1111-1111-111111111111";
    const narrowed = await asRole(db, NARROWED, async () => ({
      byId: await findPersonById(db, personId),
      byIds: (await findPersonsByIds(db, [personId])).get(personId),
      byAuth: await findPersonByAuthId(db, authId),
      byAuths: (await findPersonsByAuthIds(db, [authId])).get(authId),
    }));
    for (const got of [narrowed.byId, narrowed.byIds, narrowed.byAuth, narrowed.byAuths]) {
      expect(got).toEqual({ ...visible, email: null });
    }
  });

  it("T3 — by-email reads throw the named error on a narrowed role, and the tx stays usable", async () => {
    await seedPerson(db, { fullName: "Ada", email: "ada@test.local" });
    await asRole(db, NARROWED, async () => {
      for (const email of ["ada@test.local", "nobody@test.local"]) {
        // Existing AND non-existent: a narrowed login must never read as "no such person".
        await expect(findPersonByEmail(db, email)).rejects.toBeInstanceOf(
          PersonEmailNotVisibleError,
        );
        await expect(findActivePersonByEmail(db, email)).rejects.toBeInstanceOf(
          PersonEmailNotVisibleError,
        );
      }
      // No failed statement was issued, so the transaction is still usable.
      const alive = await db.query("select 1 as ok");
      expect(alive.rows[0]!.ok).toBe(1);
    });
  });

  it("T3 — by-email reads on a visible role keep today's results (a row, or null)", async () => {
    await seedPerson(db, { fullName: "Ada", email: "ada@test.local" });
    expect((await findPersonByEmail(db, "ADA@test.local"))!.fullName).toBe("Ada");
    expect(await findPersonByEmail(db, "nobody@test.local")).toBeNull();
    expect((await findActivePersonByEmail(db, "ada@test.local"))!.fullName).toBe("Ada");
  });

  it("T4 — the picker on a narrowed role searches by name only, with email null", async () => {
    await seedPerson(db, { fullName: "Lerato Mokoena", email: "lerato.m@bw.co.za" });
    await seedPerson(db, { fullName: "Rose Lerato Sithole", email: "rose.s@bw.co.za" });
    await asRole(db, NARROWED, async () => {
      const rows = await listPersons(db, { query: "LERATO" });
      expect(rows.map((r) => r.fullName)).toEqual(["Lerato Mokoena", "Rose Lerato Sithole"]);
      expect(rows.every((r) => r.email === null)).toBe(true);
    });
  });

  it("T4 — an email-only query on a narrowed role returns [], never an error", async () => {
    await seedPerson(db, { fullName: "Lerato Mokoena", email: "lerato.m@bw.co.za" });
    await asRole(db, NARROWED, async () => {
      await expect(listPersons(db, { query: "bw.co.za" })).resolves.toEqual([]);
    });
  });

  it("T4 — exclusion and the cap still hold on a narrowed role", async () => {
    const a = await seedPerson(db, { fullName: "Sam A", email: "a@bw.co.za" });
    await seedPerson(db, { fullName: "Sam B", email: "b@bw.co.za" });
    await seedPerson(db, { fullName: "Sam C", email: "c@bw.co.za" });
    await asRole(db, NARROWED, async () => {
      const rows = await listPersons(db, {
        query: "sam",
        limit: 2,
        excludePersonIds: [a.personId],
      });
      expect(rows.map((r) => r.fullName)).toEqual(["Sam B", "Sam C"]);
    });
  });

  it("T4 — visible role: an email-only query still matches (today's rule)", async () => {
    await seedPerson(db, { fullName: "Aisha Patel", email: "aisha.patel@bananaworld.co.za" });
    const rows = await listPersons(db, { query: "bananaworld" });
    expect(rows.map((r) => r.fullName)).toEqual(["Aisha Patel"]);
    expect(rows[0]!.email).toBe("aisha.patel@bananaworld.co.za");
  });

  it("T5 — the paged id-limited read works unchanged on a narrowed role", async () => {
    const a = await seedPerson(db, { fullName: "Thabo", email: "t@bw.co.za" });
    const page = await asRole(db, NARROWED, () =>
      pagePersonsByIds(db, { ids: [a.personId], limit: 10 }),
    );
    expect(page.total).toBe(1);
    expect(page.rows[0]!.fullName).toBe("Thabo");
  });

  it("T6 — no caching across transactions: narrowed → visible → narrowed on one client", async () => {
    const { personId } = await seedPerson(db, { fullName: "Ada", email: "ada@test.local" });
    const first = await asRole(db, NARROWED, () => findPersonById(db, personId));
    const second = await findPersonById(db, personId);
    const third = await asRole(db, NARROWED, () => findPersonById(db, personId));
    expect(first!.email).toBeNull();
    expect(second!.email).toBe("ada@test.local");
    expect(third!.email).toBeNull();
  });

  it("T7 — a role that inherits table-level SELECT counts as visible", async () => {
    await seedPerson(db, { fullName: "Ada", email: "ada@test.local" });
    const seen = await asRole(db, MEMBER, () => findPersonByEmail(db, "ada@test.local"));
    expect(seen!.email).toBe("ada@test.local");
  });

  it("T8 — findPersonByLogin on a narrowed role still fails loudly (login is withheld too)", async () => {
    await seedPerson(db, { fullName: "Ada", email: "ada@test.local" });
    await asRole(db, NARROWED, async () => {
      await expect(findPersonByLogin(db, "ada")).rejects.toMatchObject({ code: "42501" });
    });
  });
});
