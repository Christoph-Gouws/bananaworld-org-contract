/**
 * The company's registered address on the `legal_entity` master read: the stub companies, the
 * central select and the release note.
 */
import { readFileSync } from "node:fs";

import { afterEach, describe, expect, it } from "vitest";

import {
  configureOrgContract,
  readMaster,
  resetOrgContractConfig,
  STUB_MASTERS,
  type MasterName,
} from "../../src/index";
import type { Queryable } from "../../src/queryable";

const EIGHT_COLUMNS = [
  "id",
  "name",
  "slug",
  "status",
  "functional_currency",
  "default_language",
  "registration_no",
  "tax_no",
];

function readText(relative: string): string {
  return readFileSync(new URL(relative, import.meta.url), "utf8");
}

/** A central-mode connection that answers the app gate and records every statement. */
async function selectSentFor(master: MasterName): Promise<string> {
  const sent: string[] = [];
  const db = {
    query: async (sql: string) => {
      sent.push(sql);
      return { rows: sql.includes("org.v_master_") ? [] : [{ status: "active" }] };
    },
  } as unknown as Queryable;
  await readMaster(db, { master, appCode: "dc" });
  return sent.find((sql) => sql.includes("org.v_master_"))!;
}

afterEach(() => resetOrgContractConfig());

describe("stub companies carry registered_address", () => {
  const companies = STUB_MASTERS.legal_entity;

  it("every company has the nine keys, with a multi-line address and an empty one", () => {
    for (const company of companies) {
      expect(Object.keys(company)).toEqual([...EIGHT_COLUMNS, "registered_address"]);
    }
    const addresses = companies.map((c) => c.registered_address);
    expect(addresses.some((a) => typeof a === "string" && a.includes("\n"))).toBe(true);
    expect(addresses).toContain(null);
  });

  it("leaves the other eight values as they were", () => {
    expect(companies.map((c) => EIGHT_COLUMNS.slice(1).map((key) => c[key]))).toEqual([
      ["Stub DC Operator", "stub-dc-operator", "active", "ZAR", "en", null, null],
      ["Stub Green Farms", "stub-green-farms", "active", "ZAR", null, null, null],
      ["Stub Transport Co", "stub-transport", "inactive", "ZAR", null, null, null],
    ]);
  });
});

describe("central selects", () => {
  it("the company select keeps its eight columns in order, with the address last", async () => {
    configureOrgContract({ mastersMode: () => "central" });
    expect(await selectSentFor("legal_entity")).toContain(
      "select t.id::text as id, t.name, t.slug, t.status, t.functional_currency, " +
        "t.default_language, t.registration_no, t.tax_no, t.registered_address " +
        "from org.v_master_legal_entity t",
    );
  });

  it("no other master asks for the address", async () => {
    configureOrgContract({ mastersMode: () => "central" });
    for (const master of ["entity_role", "site", "asset", "farm"] as const) {
      expect(await selectSentFor(master)).not.toContain("registered_address");
    }
  });
});

describe("the release", () => {
  it("is at least 0.13.0", () => {
    const { version } = JSON.parse(readText("../../package.json")) as { version: string };
    const [major, minor] = version.split(".").map(Number);
    expect(major! > 0 || minor! >= 13).toBe(true);
  });

  it("has a README section naming the migration, the ordering rule and the parity helper", () => {
    const readme = readText("../../README.md");
    const start = readme.search(/^## Release 0\.13\.0\b/m);
    expect(start).toBeGreaterThan(-1);
    const section = readme.slice(start).split(/\n## /)[0];
    expect(section).toContain("20261231000001");
    expect(section).toContain("Do not move to this version");
    expect(section).toContain("tests/integration/_helpers/masters.ts");
  });
});
