/**
 * CR-ORG-CONTRACT-003 — the people reads after the clean-up (the twin by-id reads merged into
 * private helpers, the id-list rule written once). Behaviour-preserving: each test pins TODAY's
 * statement text, parameters, statement count and result, so every consumer, on any pin, sees
 * byte-identical behaviour. Scripted fake connection (no database), in the style of
 * tests/unit/person-read-email-visibility.test.ts.
 */
import { afterEach, describe, expect, it } from "vitest";

import { configureOrgContract, resetOrgContractConfig } from "../../src/config";
import { resolveOpenStationSession } from "../../src/auth/station-attribution";
import {
  findPersonByAuthId,
  findPersonById,
  findPersonByIdNoEmail,
  findPersonsByAuthIds,
  findPersonsByIds,
  findPersonsByIdsNoEmail,
  listPersons,
  pagePersonsByIds,
  type CentralPerson,
} from "../../src/identity/person-read";
import type { Queryable } from "../../src/queryable";

const A = "00000000-0000-0000-0000-00000000000a";
const B = "00000000-0000-0000-0000-00000000000b";
const C = "7b1e2f33-5678-4abc-9def-aabbccddeeff";
const LE = "00000000-0000-0000-0000-0000000000aa";

const MALFORMED = [
  "",
  "not-a-uuid",
  A.slice(1),
  `${A}0`,
  `{${A}}`,
  ` ${A}`,
  `${A}\n`,
  A.replace(/-/g, ""),
  "0000000g-0000-0000-0000-00000000000a",
];

// Today's statement texts, byte for byte (src/identity/email-visibility.ts, person-read.ts).
const PROBE_SQL =
  "select has_column_privilege(current_user, 'org.person', 'email', 'SELECT') as email_visible";
const SELECT_SQL =
  "select id::text as id, full_name, home_legal_entity_id::text as legal_entity_id, " +
  "status, email, auth_user_id::text as auth_user_id from org.person";
const SELECT_NO_EMAIL_SQL =
  "select id::text as id, full_name, home_legal_entity_id::text as legal_entity_id, " +
  "status, null::text as email, auth_user_id::text as auth_user_id from org.person";

interface Recorded {
  text: string;
  values: readonly unknown[] | undefined;
}

function personRow(id: string, withheld: boolean): Record<string, unknown> {
  return {
    id,
    full_name: `Person ${id.slice(-4)}`,
    legal_entity_id: LE,
    status: "active",
    email: withheld ? null : `p${id.slice(-4)}@test.local`,
    auth_user_id: id,
  };
}

function personOf(id: string, withEmail: boolean): CentralPerson {
  return {
    personId: id,
    fullName: `Person ${id.slice(-4)}`,
    legalEntityId: LE,
    status: "active",
    email: withEmail ? `p${id.slice(-4)}@test.local` : null,
    authUserId: id,
  };
}

/** Answers the email probe with `visible`; any other statement returns one row per distinct id
 *  it was given that `present` accepts, with email withheld when the statement withholds it. */
function personDb(visible: boolean, present: (id: string) => boolean = () => true) {
  const calls: Recorded[] = [];
  const db: Queryable = {
    async query(text, values) {
      calls.push({ text, values });
      if (text.includes("has_column_privilege")) {
        return { rows: [{ email_visible: visible }] };
      }
      const first = values?.[0];
      const asked: unknown[] = Array.isArray(first) ? first : [first];
      const withheld = text.includes("null::text as email");
      const seen = new Set<string>();
      const rows: Array<Record<string, unknown>> = [];
      for (const key of asked) {
        const id = typeof key === "string" ? key.toLowerCase() : "";
        if (id !== "" && !seen.has(id) && present(id)) {
          seen.add(id);
          rows.push(personRow(id, withheld));
        }
      }
      return { rows };
    },
  };
  return { db, calls };
}

/** Records every statement and answers each with the same rows. */
function recordingDb(answer: Array<Record<string, unknown>>) {
  const calls: Recorded[] = [];
  const db: Queryable = {
    async query(text, values) {
      calls.push({ text, values });
      return { rows: answer };
    },
  };
  return { db, calls };
}

// ---------------------------------------------------------------------------
// AC-3 — the single-id twins (findPersonById / findPersonByIdNoEmail), merged privately.
// ---------------------------------------------------------------------------

describe("CR-ORG-CONTRACT-003 AC-3 — the by-id reads keep today's statements", () => {
  it("AC-3 findPersonById, email readable: the probe, then today's statement by id", async () => {
    const { db, calls } = personDb(true);
    expect(await findPersonById(db, A)).toEqual(personOf(A, true));
    expect(calls).toEqual([
      { text: PROBE_SQL, values: undefined },
      { text: `${SELECT_SQL} where id = $1`, values: [A] },
    ]);
  });

  it("AC-3 findPersonById, narrowed login: the probe, then the email-free statement", async () => {
    const { db, calls } = personDb(false);
    expect(await findPersonById(db, A)).toEqual(personOf(A, false));
    expect(calls).toEqual([
      { text: PROBE_SQL, values: undefined },
      { text: `${SELECT_NO_EMAIL_SQL} where id = $1`, values: [A] },
    ]);
  });

  it("AC-3 findPersonByIdNoEmail: one email-free statement and no probe, on any role", async () => {
    for (const visible of [true, false]) {
      const { db, calls } = personDb(visible);
      expect(await findPersonByIdNoEmail(db, A)).toEqual(personOf(A, false));
      expect(calls).toEqual([{ text: `${SELECT_NO_EMAIL_SQL} where id = $1`, values: [A] }]);
    }
  });

  it("AC-3 an id with no central record is a clean null on both by-id reads", async () => {
    const { db } = personDb(true, () => false);
    expect(await findPersonById(db, A)).toBeNull();
    expect(await findPersonByIdNoEmail(db, A)).toBeNull();
  });

  it("AC-3 the id is sent exactly as given, in any letter case", async () => {
    const upper = C.toUpperCase();
    const probing = personDb(true);
    const free = personDb(true);
    await findPersonById(probing.db, upper);
    await findPersonByIdNoEmail(free.db, upper);
    expect(probing.calls[1]!.values).toEqual([upper]);
    expect(free.calls[0]!.values).toEqual([upper]);
  });

  it("AC-3 a malformed id is a clean null with ZERO database calls (no probe either)", async () => {
    const { db, calls } = personDb(true);
    for (const bad of MALFORMED) {
      expect(await findPersonById(db, bad)).toBeNull();
      expect(await findPersonByIdNoEmail(db, bad)).toBeNull();
      expect(await findPersonByAuthId(db, bad)).toBeNull();
    }
    expect(calls).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// AC-2 / AC-3 — the batch reads: one statement, only the valid de-duplicated ids.
// ---------------------------------------------------------------------------

describe("CR-ORG-CONTRACT-003 AC-2/AC-3 — the batch reads keep today's statements", () => {
  it("AC-3 findPersonsByIds, email readable: probe + one statement with the clean id list", async () => {
    const { db, calls } = personDb(true);
    const map = await findPersonsByIds(db, [B, "bad", A, B, "", A]);
    expect(calls).toEqual([
      { text: PROBE_SQL, values: undefined },
      { text: `${SELECT_SQL} where id = any($1::uuid[])`, values: [[B, A]] },
    ]);
    expect([...map.entries()]).toEqual([
      [B, personOf(B, true)],
      [A, personOf(A, true)],
    ]);
  });

  it("AC-3 findPersonsByIds, narrowed login: probe + the email-free statement", async () => {
    const { db, calls } = personDb(false);
    const map = await findPersonsByIds(db, [A, "bad", A]);
    expect(calls).toEqual([
      { text: PROBE_SQL, values: undefined },
      { text: `${SELECT_NO_EMAIL_SQL} where id = any($1::uuid[])`, values: [[A]] },
    ]);
    expect([...map.entries()]).toEqual([[A, personOf(A, false)]]);
  });

  it("AC-3 findPersonsByIdsNoEmail: one email-free statement, no probe, same id list", async () => {
    for (const visible of [true, false]) {
      const { db, calls } = personDb(visible);
      const map = await findPersonsByIdsNoEmail(db, [B, "bad", A, B]);
      expect(calls).toEqual([
        { text: `${SELECT_NO_EMAIL_SQL} where id = any($1::uuid[])`, values: [[B, A]] },
      ]);
      expect([...map.entries()]).toEqual([
        [B, personOf(B, false)],
        [A, personOf(A, false)],
      ]);
    }
  });

  it("AC-2 a list with no valid id gives an empty Map and makes ZERO calls", async () => {
    const { db, calls } = personDb(true);
    for (const ids of [[], MALFORMED]) {
      expect((await findPersonsByIds(db, ids)).size).toBe(0);
      expect((await findPersonsByIdsNoEmail(db, ids)).size).toBe(0);
      expect((await findPersonsByAuthIds(db, ids)).size).toBe(0);
    }
    expect(calls).toEqual([]);
  });

  it("AC-3 ids with no central record are simply absent from the Map", async () => {
    const { db } = personDb(true, (id) => id === A);
    expect([...(await findPersonsByIds(db, [A, B])).keys()]).toEqual([A]);
    expect([...(await findPersonsByIdsNoEmail(db, [A, B])).keys()]).toEqual([A]);
  });

  it("AC-2 findPersonsByAuthIds: probe + one statement by login id, keyed by login id", async () => {
    const { db, calls } = personDb(true);
    const map = await findPersonsByAuthIds(db, [C, "bad", A, C]);
    expect(calls).toEqual([
      { text: PROBE_SQL, values: undefined },
      { text: `${SELECT_SQL} where auth_user_id = any($1::uuid[])`, values: [[C, A]] },
    ]);
    expect([...map.keys()]).toEqual([C, A]);
  });

  it("AC-2 findPersonsByAuthIds leaves out a person who has no login", async () => {
    const db: Queryable = {
      async query(text) {
        if (text.includes("has_column_privilege")) {
          return { rows: [{ email_visible: true }] };
        }
        return { rows: [{ ...personRow(A, false), auth_user_id: null }] };
      },
    };
    expect((await findPersonsByAuthIds(db, [A])).size).toBe(0);
  });

  it("AC-2 listPersons excludes only the valid, de-duplicated ids, or null when none", async () => {
    const cases: Array<{ exclude: readonly string[] | undefined; want: string[] | null }> = [
      { exclude: [A, "bad", A, B], want: [A, B] },
      { exclude: MALFORMED, want: null },
      { exclude: [], want: null },
      { exclude: undefined, want: null },
    ];
    for (const { exclude, want } of cases) {
      const { db, calls } = recordingDb([]);
      await listPersons(db, { query: "ada", excludePersonIds: exclude });
      expect(calls).toHaveLength(2);
      expect(calls[1]!.values![1]).toEqual(want);
    }
  });

  it("AC-2 pagePersonsByIds sends only the valid, de-duplicated ids; none valid, no call", async () => {
    const { db, calls } = recordingDb([{ rows: null, total: 0, offset: 0 }]);
    await pagePersonsByIds(db, { ids: [C, "bad", C, A.toUpperCase(), A], limit: 10 });
    expect(calls).toHaveLength(1);
    expect(calls[0]!.values![0]).toEqual([C, A.toUpperCase(), A]);
    const none = await pagePersonsByIds(db, { ids: MALFORMED, limit: 10 });
    expect(none).toEqual({ rows: [], total: 0, offset: 0 });
    expect(calls).toHaveLength(1);
  });
});

// ---------------------------------------------------------------------------
// AC-4 — station attribution: its private regex copy is replaced by the shared one.
// ---------------------------------------------------------------------------

describe("CR-ORG-CONTRACT-003 AC-4 — station attribution keeps its id check", () => {
  afterEach(() => {
    resetOrgContractConfig();
  });

  it("AC-4 a malformed session id is null with ZERO calls, even with no tables configured", async () => {
    resetOrgContractConfig();
    const { db, calls } = recordingDb([]);
    for (const bad of MALFORMED) {
      expect(await resolveOpenStationSession(db, bad)).toBeNull();
    }
    expect(calls).toEqual([]);
  });

  it("AC-4 a well-formed id in any letter case is looked up: probe, then one read by it", async () => {
    configureOrgContract({
      stationTables: { station: "rms.station", stationSession: "rms.station_session" },
    });
    for (const id of [C, C.toUpperCase()]) {
      const { db, calls } = recordingDb([]);
      expect(await resolveOpenStationSession(db, id)).toBeNull();
      expect(calls).toHaveLength(2);
      expect(calls[0]!.text).toBe(PROBE_SQL);
      expect(calls[1]!.values).toEqual([id]);
    }
  });
});
