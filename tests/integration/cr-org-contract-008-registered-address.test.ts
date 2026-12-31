/**
 * The company's registered address read centrally, against the stand-in org.* schema.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Client } from "pg";

import { configureOrgContract, readMaster, resetOrgContractConfig } from "../../src/index";
import { connect, resetOrgSchema, testDatabaseUrl } from "./setup";

const RUN = testDatabaseUrl() ? describe : describe.skip;

const ADDRESS = "12 Harbour Road\nUnit 4\nMaputo";

RUN("readMaster legal_entity — registered_address (integration)", () => {
  let db: Client;

  beforeAll(async () => {
    db = await connect();
  });
  afterAll(async () => {
    await db?.end();
  });

  beforeEach(async () => {
    resetOrgContractConfig();
    configureOrgContract({ isProductionEnv: () => false, mastersMode: () => "central" });
    await resetOrgSchema(db);
    await db.query(
      `insert into org.v_master_legal_entity (name, slug, registered_address) values
         ('Alpha Co', 'alpha', $1),
         ('Beta Co', 'beta', null)`,
      [ADDRESS],
    );
  });

  async function company(slug: string) {
    const { items } = await readMaster(db, { master: "legal_entity", appCode: "dc" });
    return items.find((r) => r.slug === slug)!;
  }

  it("returns a multi-line address exactly as stored", async () => {
    expect((await company("alpha")).registered_address).toBe(ADDRESS);
  });

  it("returns the key with null when there is no address", async () => {
    expect(await company("beta")).toHaveProperty("registered_address", null);
  });

  it("returns exactly the eight earlier keys plus registered_address", async () => {
    expect(Object.keys(await company("alpha"))).toEqual([
      "id",
      "name",
      "slug",
      "status",
      "functional_currency",
      "default_language",
      "registration_no",
      "tax_no",
      "registered_address",
    ]);
  });
});
