/**
 * CR-ORG-CONTRACT-003 — monthly clean-up (CLEANUP-ORG-CONTRACT-2026-11): the ONE "valid,
 * de-duplicated person-id list" rule, written once as `validUuids` and used by every people
 * lookup. The change is behaviour-preserving, so every rule here is TODAY's behaviour, checked
 * against an independently written oracle on seeded random lists (this repo has no property
 * library). Replay a failure with CR003_SEED=<seed>; every failing assertion prints its seed.
 */
import { afterEach, describe, expect, it } from "vitest";

import { configureOrgContract, resetOrgContractConfig } from "../../src/config";
import { resolveOpenStationSession } from "../../src/auth/station-attribution";
import {
  findPersonById,
  findPersonByIdNoEmail,
  findPersonsByAuthIds,
  findPersonsByIds,
  findPersonsByIdsNoEmail,
  listPersons,
  pagePersonsByIds,
} from "../../src/identity/person-read";
import { UUID_RE, validUuids } from "../../src/identity/person-shared";
import type { Queryable } from "../../src/queryable";

const A = "00000000-0000-0000-0000-00000000000a";
const B = "00000000-0000-0000-0000-00000000000b";
const C = "7b1e2f33-5678-4abc-9def-aabbccddeeff";
const UUID_SOURCE = "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$";

const SEED = Number(process.env.CR003_SEED ?? Math.floor(Math.random() * 2147483647));
const CASES = 250;

// ---------------------------------------------------------------------------
// Seeded generator + an independently written oracle of the rule.
// ---------------------------------------------------------------------------

/** Park-Miller generator: deterministic for a seed, values in [0, 1). */
function seededRandom(seed: number): () => number {
  let state = (Math.abs(Math.floor(seed)) % 2147483646) + 1;
  return () => {
    state = (state * 48271) % 2147483647;
    return (state - 1) / 2147483646;
  };
}

function hex(rand: () => number, length: number): string {
  let out = "";
  for (let i = 0; i < length; i += 1) {
    out += Math.floor(rand() * 16).toString(16);
  }
  return out;
}

function randomUuid(rand: () => number): string {
  return `${hex(rand, 8)}-${hex(rand, 4)}-${hex(rand, 4)}-${hex(rand, 4)}-${hex(rand, 12)}`;
}

function malformedFrom(rand: () => number, u: string): string {
  const forms = [
    "",
    "not-a-uuid",
    u.slice(1),
    `${u}0`,
    `{${u}}`,
    ` ${u}`,
    `${u}\n`,
    u.replace(/-/g, ""),
    `g${u.slice(1)}`,
  ];
  return forms[Math.floor(rand() * forms.length)]!;
}

/** A random id list: well-formed ids, upper-case ids, malformed ids and repeats. */
function randomIds(rand: () => number): string[] {
  const length = Math.floor(rand() * 12);
  const ids: string[] = [];
  for (let i = 0; i < length; i += 1) {
    const roll = rand();
    const fresh = randomUuid(rand);
    if (roll < 0.3 && ids.length > 0) {
      ids.push(ids[Math.floor(rand() * ids.length)]!);
    } else if (roll < 0.45) {
      ids.push(fresh.toUpperCase());
    } else if (roll < 0.7) {
      ids.push(malformedFrom(rand, fresh));
    } else {
      ids.push(fresh);
    }
  }
  return ids;
}

const PART_SIZES = [8, 4, 4, 4, 12];
const HEX = /^[0-9a-fA-F]+$/;

/** Written without the package's regex: five dash-separated hex groups of 8-4-4-4-12. */
function oracleValid(id: string): boolean {
  const parts = id.split("-");
  if (parts.length !== PART_SIZES.length) {
    return false;
  }
  return parts.every((p, i) => p.length === PART_SIZES[i] && HEX.test(p));
}

/** The rule: keep well-formed ids, drop exact repeats, keep first-seen order. */
function oracle(ids: readonly string[]): string[] {
  const out: string[] = [];
  for (const id of ids) {
    if (oracleValid(id) && !out.includes(id)) {
      out.push(id);
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// A scripted connection: records every statement; answers the email probe with `visible` and
// any id read with one person row per distinct id asked (email withheld when the SQL withholds).
// ---------------------------------------------------------------------------

interface Recorded {
  text: string;
  values: readonly unknown[];
}

const PROBE = "has_column_privilege";

function idsAsked(text: string, values: readonly unknown[]): string[] {
  const first = values[0];
  if (Array.isArray(first)) {
    return first.filter((v): v is string => typeof v === "string");
  }
  if (typeof first === "string" && text.includes("= $1")) {
    return [first];
  }
  return [];
}

function personRow(id: string, withheld: boolean): Record<string, unknown> {
  return {
    id,
    full_name: `Person ${id.slice(-4)}`,
    legal_entity_id: A,
    status: "active",
    email: withheld ? null : `p${id.slice(-4)}@test.local`,
    auth_user_id: id,
  };
}

function fakeDb(visible: boolean) {
  const calls: Recorded[] = [];
  const db: Queryable = {
    async query(text, values) {
      const vals = values ?? [];
      calls.push({ text, values: vals });
      if (text.includes(PROBE)) {
        return { rows: [{ email_visible: visible }] };
      }
      const withheld = text.includes("null::text as email");
      const seen = new Set<string>();
      const rows: Array<Record<string, unknown>> = [];
      for (const asked of idsAsked(text, vals)) {
        const id = asked.toLowerCase();
        if (!seen.has(id)) {
          seen.add(id);
          rows.push(personRow(id, withheld));
        }
      }
      return { rows };
    },
  };
  return { db, calls };
}

const dataOf = (calls: Recorded[]) => calls.filter((c) => !c.text.includes(PROBE));

type Read = (db: Queryable) => Promise<unknown>;

async function run(read: Read): Promise<Recorded[]> {
  const { db, calls } = fakeDb(true);
  await read(db);
  return calls;
}

// ---------------------------------------------------------------------------
// AC-1 — the helper itself.
// ---------------------------------------------------------------------------

describe("CR-ORG-CONTRACT-003 AC-1 — validUuids, the single home of the id-list rule", () => {
  it("AC-1 drops malformed ids: empty, wrong length, braces, spaces, newline, non-hex", () => {
    const malformed = [
      "",
      "not-a-uuid",
      A.slice(1),
      `${A}0`,
      `{${A}}`,
      ` ${A}`,
      `${A} `,
      `${A}\n`,
      A.replace(/-/g, ""),
      "0000000g-0000-0000-0000-00000000000a",
    ];
    expect(validUuids(malformed)).toEqual([]);
    expect(validUuids([...malformed, B])).toEqual([B]);
  });

  it("AC-1 removes exact duplicates and keeps first-seen order", () => {
    expect(validUuids([C, A, C, B, A])).toEqual([C, A, B]);
  });

  it("AC-1 accepts any letter case and, as today, keeps case variants as separate ids", () => {
    const upper = C.toUpperCase();
    expect(validUuids([upper])).toEqual([upper]);
    expect(validUuids([C, upper, C])).toEqual([C, upper]);
  });

  it("AC-1 empty in gives empty out, and the caller's list is never changed", () => {
    expect(validUuids([])).toEqual([]);
    const input: readonly string[] = Object.freeze([B, B, "bad", A]);
    expect(validUuids(input)).toEqual([B, A]);
    expect(input).toEqual([B, B, "bad", A]);
  });

  it("AC-1 the shared UUID_RE keeps exactly today's pattern and flags", () => {
    expect(UUID_RE.source).toBe(UUID_SOURCE);
    expect(UUID_RE.flags).toBe("i");
  });

  it("AC-1 property: equals the rule (valid, deduped, first-seen order) on random lists", () => {
    const rand = seededRandom(SEED);
    for (let i = 0; i < CASES; i += 1) {
      const ids = randomIds(rand);
      const why = `seed=${SEED} case=${i} ids=${JSON.stringify(ids)}`;
      const got = validUuids(ids);
      expect(got, why).toEqual(oracle(ids));
      expect(validUuids(got), why).toEqual(got);
      const allWellFormed = got.every((id) => UUID_RE.test(id));
      expect(allWellFormed, why).toBe(true);
    }
  });
});

// ---------------------------------------------------------------------------
// AC-2 / AC-3 — every list read uses the rule; the merged twins stay identical.
// ---------------------------------------------------------------------------

describe("CR-ORG-CONTRACT-003 AC-2/AC-3 — the people reads follow the one rule", () => {
  it("AC-2 property: every people list read sends exactly validUuids(ids), or nothing", async () => {
    const rand = seededRandom(SEED + 1);
    for (let i = 0; i < CASES; i += 1) {
      const ids = randomIds(rand);
      const want = oracle(ids);
      const why = `seed=${SEED} case=${i} ids=${JSON.stringify(ids)}`;
      const batchReads: Read[] = [
        (db) => findPersonsByIds(db, ids),
        (db) => findPersonsByIdsNoEmail(db, ids),
        (db) => findPersonsByAuthIds(db, ids),
        (db) => pagePersonsByIds(db, { ids, limit: 10 }),
      ];
      for (const read of batchReads) {
        const calls = await run(read);
        if (want.length === 0) {
          expect(calls, why).toEqual([]);
        } else {
          const data = dataOf(calls);
          expect(data.length, why).toBe(1);
          expect(data[0]!.values[0], why).toEqual(want);
        }
      }
      const pickerOpts = { query: "ada", excludePersonIds: ids };
      const picker = dataOf(await run((db) => listPersons(db, pickerOpts)));
      expect(picker[0]!.values[1], why).toEqual(want.length > 0 ? want : null);
    }
  });

  it("AC-3 property: each merged by-id read still equals its email-free twin", async () => {
    const rand = seededRandom(SEED + 2);
    for (let i = 0; i < CASES; i += 1) {
      const ids = randomIds(rand);
      const why = `seed=${SEED} case=${i} ids=${JSON.stringify(ids)}`;
      const expectedCalls = oracle(ids).length > 0 ? 1 : 0;

      // Narrowed login: the email-probing batch read == the email-free batch read, plus 1 probe.
      const probing = fakeDb(false);
      const free = fakeDb(false);
      const many = await findPersonsByIds(probing.db, ids);
      const manyFree = await findPersonsByIdsNoEmail(free.db, ids);
      expect([...many.entries()], why).toEqual([...manyFree.entries()]);
      expect(dataOf(probing.calls), why).toEqual(free.calls);
      expect(free.calls.length, why).toBe(expectedCalls);
      expect(probing.calls.length, why).toBe(expectedCalls * 2);

      // Email readable: same people, the email-free read just withholds the email.
      const visible = fakeDb(true);
      const shown = await findPersonsByIds(visible.db, ids);
      const shownNoEmail = [...shown.entries()].map(([k, p]) => [k, { ...p, email: null }]);
      expect(shownNoEmail, why).toEqual([...manyFree.entries()]);

      // The single-id twins, one id at a time.
      for (const id of ids) {
        const one = fakeDb(false);
        const oneFree = fakeDb(false);
        const single = await findPersonById(one.db, id);
        const singleFree = await findPersonByIdNoEmail(oneFree.db, id);
        const whyOne = `${why} id=${JSON.stringify(id)}`;
        expect(single, whyOne).toEqual(singleFree);
        expect(dataOf(one.calls), whyOne).toEqual(oneFree.calls);
        expect(oneFree.calls.length, whyOne).toBe(oracleValid(id) ? 1 : 0);
        expect(one.calls.length, whyOne).toBe(oracleValid(id) ? 2 : 0);
      }
    }
  });
});

// ---------------------------------------------------------------------------
// AC-4 — station attribution now uses the shared regex; the accepted ids must not move.
// ---------------------------------------------------------------------------

describe("CR-ORG-CONTRACT-003 AC-4 — station attribution uses the shared id rule", () => {
  afterEach(() => {
    resetOrgContractConfig();
  });

  it("AC-4 property: a session id is looked up only when it is a well-formed uuid", async () => {
    configureOrgContract({
      stationTables: { station: "rms.station", stationSession: "rms.station_session" },
    });
    const rand = seededRandom(SEED + 3);
    for (let i = 0; i < CASES; i += 1) {
      for (const id of randomIds(rand)) {
        const why = `seed=${SEED} case=${i} id=${JSON.stringify(id)}`;
        const { db, calls } = fakeDb(true);
        expect(await resolveOpenStationSession(db, id), why).toBeNull();
        expect(calls.length, why).toBe(oracleValid(id) ? 2 : 0);
      }
    }
  });
});
