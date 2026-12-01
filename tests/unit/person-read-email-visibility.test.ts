/**
 * CR-ORG-CONTRACT-005 — the person reads on a narrowed login (no `org.person.email` privilege),
 * proven with a scripted fake connection (no database). The real-Postgres proof of the same
 * behaviour is tests/integration/person-read-narrowed.test.ts.
 */
import { describe, expect, it } from "vitest";

import {
  findPersonById,
  findPersonByEmail,
  findActivePersonByEmail,
  findPersonsByIds,
  listPersons,
  PersonEmailNotVisibleError,
} from "../../src/index";
import type { Queryable } from "../../src/index";

interface Recorded {
  text: string;
  values: readonly unknown[] | undefined;
}

const PERSON_ROW = {
  id: "00000000-0000-0000-0000-00000000000a",
  full_name: "Ada Lovelace",
  legal_entity_id: "00000000-0000-0000-0000-0000000000aa",
  status: "active",
  email: "ada@test.local",
  auth_user_id: null,
};
const ID = "00000000-0000-0000-0000-00000000000a";

/** `visible`: what the probe answers — true / false, or "no-row" for an empty probe result. */
function scriptedDb(visible: boolean | "no-row", dataRows: Array<Record<string, unknown>> = []) {
  const calls: Recorded[] = [];
  const db: Queryable = {
    async query(text, values) {
      calls.push({ text, values });
      if (text.includes("has_column_privilege")) {
        return { rows: visible === "no-row" ? [] : [{ email_visible: visible }] };
      }
      // Mirror Postgres: a statement that selects `null::text as email` returns no email.
      const withheld = text.includes("null::text as email");
      return { rows: dataRows.map((r) => (withheld ? { ...r, email: null } : r)) };
    },
  };
  return { db, calls };
}

const probes = (calls: Recorded[]) => calls.filter((c) => c.text.includes("has_column_privilege"));
const dataOf = (calls: Recorded[]) => calls.filter((c) => !c.text.includes("has_column_privilege"));

describe("CR-ORG-CONTRACT-005 — find* reads (unit)", () => {
  it("narrowed role: the by-id read names no email column and returns email null", async () => {
    const { db, calls } = scriptedDb(false, [PERSON_ROW]);
    const person = await findPersonById(db, ID);
    const sql = dataOf(calls)[0]!.text;
    expect(sql).toContain("null::text as email");
    expect(sql.replace("null::text as email", "")).not.toContain("email");
    expect(person).toEqual({
      personId: ID,
      fullName: "Ada Lovelace",
      legalEntityId: "00000000-0000-0000-0000-0000000000aa",
      status: "active",
      email: null,
      authUserId: null,
    });
  });

  it("visible role: the by-id read runs today's statement text unchanged", async () => {
    const { db, calls } = scriptedDb(true, [PERSON_ROW]);
    const person = await findPersonById(db, ID);
    expect(dataOf(calls)[0]!.text).toContain("status, email, auth_user_id::text as auth_user_id");
    expect(dataOf(calls)[0]!.text).not.toContain("null::text as email");
    expect(person!.email).toBe("ada@test.local");
  });

  it("a probe with no row is treated as visible (fail-safe to today's statement)", async () => {
    const { db, calls } = scriptedDb("no-row", [PERSON_ROW]);
    await findPersonById(db, ID);
    expect(dataOf(calls)[0]!.text).toContain("status, email, auth_user_id::text as auth_user_id");
  });

  it("the probe is asked on EVERY call — two reads make two probes (never cached)", async () => {
    const { db, calls } = scriptedDb(false, [PERSON_ROW]);
    await findPersonById(db, ID);
    await findPersonById(db, ID);
    expect(probes(calls)).toHaveLength(2);
  });

  it("findPersonByEmail on a narrowed role throws the named error after exactly one call", async () => {
    const { db, calls } = scriptedDb(false, [PERSON_ROW]);
    await expect(findPersonByEmail(db, "ada@test.local")).rejects.toBeInstanceOf(
      PersonEmailNotVisibleError,
    );
    expect(calls).toHaveLength(1); // the probe only: no SELECT is issued
    expect(probes(calls)).toHaveLength(1);
  });

  it("the named error carries its name and no echo of the looked-up email", async () => {
    const { db } = scriptedDb(false, []);
    const err = await findPersonByEmail(db, "secret.person@test.local").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(PersonEmailNotVisibleError);
    expect((err as Error).name).toBe("PersonEmailNotVisibleError");
    expect((err as Error).message).not.toContain("secret.person");
  });

  it("findActivePersonByEmail inherits the throw on a narrowed role (no silent null)", async () => {
    const { db } = scriptedDb(false, []);
    await expect(findActivePersonByEmail(db, "ada@test.local")).rejects.toBeInstanceOf(
      PersonEmailNotVisibleError,
    );
  });

  it("findPersonByEmail on a visible role keeps today's behaviour (row or null)", async () => {
    const { db, calls } = scriptedDb(true, []);
    expect(await findPersonByEmail(db, "Nobody@Test.local")).toBeNull();
    expect(dataOf(calls)[0]!.values).toEqual(["nobody@test.local"]); // still case-folded
  });

  it("findPersonsByIds on a narrowed role maps email to null on every value", async () => {
    const { db } = scriptedDb(false, [PERSON_ROW]);
    const map = await findPersonsByIds(db, [ID]);
    expect(map.get(ID)!.email).toBeNull();
  });

  it("short-circuits issue ZERO calls: malformed uuid, empty id list", async () => {
    const { db, calls } = scriptedDb(false, []);
    expect(await findPersonById(db, "not-a-uuid")).toBeNull();
    expect((await findPersonsByIds(db, [])).size).toBe(0);
    expect(calls).toHaveLength(0);
  });
});

describe("CR-ORG-CONTRACT-005 — listPersons (unit)", () => {
  it("narrowed role: the search has no email arm, returns email null, and never throws", async () => {
    const { db, calls } = scriptedDb(false, [
      { id: ID, full_name: "Ada Lovelace", status: "active", email: null },
    ]);
    const rows = await listPersons(db, { query: "ada" });
    const sql = dataOf(calls)[0]!.text;
    expect(sql).not.toMatch(/where[\s\S]*\bemail\b/);
    expect(sql).toContain("null::text as email");
    expect(rows).toEqual([
      { personId: ID, fullName: "Ada Lovelace", email: null, status: "active" },
    ]);
  });

  it("narrowed and visible statements take the same parameter values in the same order", async () => {
    const narrowed = scriptedDb(false, []);
    const visible = scriptedDb(true, []);
    const opts = { query: "50%_x", limit: 5, excludePersonIds: [ID] };
    await listPersons(narrowed.db, opts);
    await listPersons(visible.db, opts);
    expect(dataOf(narrowed.calls)[0]!.values).toEqual(dataOf(visible.calls)[0]!.values);
  });

  it("visible role: the search keeps the email arm (today's rule)", async () => {
    const { db, calls } = scriptedDb(true, []);
    await listPersons(db, { query: "ada" });
    expect(dataOf(calls)[0]!.text).toMatch(/lower\(email\) like \$1/);
  });

  it("short queries issue ZERO calls (no probe either)", async () => {
    const { db, calls } = scriptedDb(false, []);
    expect(await listPersons(db, { query: "x" })).toEqual([]);
    expect(calls).toHaveLength(0);
  });
});
