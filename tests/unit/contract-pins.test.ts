/**
 * Lockstep pins — the frozen value sets this package now owns estate-wide. A diff here is
 * a CONTRACT CHANGE: it requires an owner gate + a deliberate version bump in every
 * consumer, never a silent edit (AG-ADR-010 / the M2.3 scope decision / AG-ADR-003).
 */
import { describe, expect, it } from "vitest";

import {
  APP_CODES,
  MASTER_READ_SCOPE,
  appMayReadMaster,
  AUDIT_ACTIONS,
  AUDIT_APP_CODES,
  AUDIT_DENY_LAYERS,
  AUDIT_OUTCOMES,
  AUDIT_REDACTED_COLUMNS,
  SYSTEM_ACTOR_ID,
} from "../../src/index";

describe("consuming-app registry pin", () => {
  it("APP_CODES is exactly dc/crm/rms/mv/ph", () => {
    // mv (Manga Verde) registered at v0.4.2 — EPIC-001-M-04, DECISION-080.
    // ph (Packhouse) registered at v0.8.1 — API-CHG-011 part a, DLC-DEC-044.
    expect([...APP_CODES]).toEqual(["dc", "crm", "rms", "mv", "ph"]);
  });
});

describe("least-privilege scope matrix pin (owner-approved, M2.3 gate; farm added at v0.3.0 — EPIC-008-M006, DECISION-GATE-014; station REMOVED at v0.6.0 — EPIC-008-M003 Station Partition Doctrine v2)", () => {
  it("is exactly the approved matrix", () => {
    expect(MASTER_READ_SCOPE).toEqual({
      dc: ["legal_entity", "entity_role", "site", "asset", "farm"],
      crm: ["legal_entity", "entity_role", "site"],
      rms: ["legal_entity", "site", "asset", "farm"],
      mv: ["legal_entity", "site"], // v0.4.2 — Manga Verde (DECISION-060/080)
      ph: ["legal_entity", "site"], // v0.8.1 — Packhouse (API-CHG-011 part a, DLC-DEC-044)
    });
  });
  it("covers every registered app", () => {
    for (const app of APP_CODES) {
      expect(MASTER_READ_SCOPE[app].length).toBeGreaterThan(0);
    }
  });
  it("denies the un-granted reads", () => {
    expect(appMayReadMaster("crm", "asset")).toBe(false);
    expect(appMayReadMaster("crm", "farm")).toBe(false);
    expect(appMayReadMaster("rms", "entity_role")).toBe(false);
    expect(appMayReadMaster("dc", "farm")).toBe(true);
    expect(appMayReadMaster("ph", "site")).toBe(true);
    expect(appMayReadMaster("ph", "legal_entity")).toBe(true);
    for (const m of ["asset", "farm", "entity_role"] as const) {
      expect(appMayReadMaster("ph", m)).toBe(false);
    }
  });
});

describe("estate audit standard pin (AG-ADR-003)", () => {
  it("app codes / outcomes / deny layers are the frozen sets", () => {
    expect([...AUDIT_APP_CODES]).toEqual(["dc", "crm", "rms", "mv", "ph", "org"]);
    expect([...AUDIT_OUTCOMES]).toEqual(["success", "denied", "failed"]);
    expect([...AUDIT_DENY_LAYERS]).toEqual(["middleware", "repository", "rls", "trigger"]);
  });
  it("actions include the full estate superset", () => {
    for (const action of [
      "create",
      "update",
      "deactivate",
      "pin_issue",
      "pin_reset",
      "role_assign",
      "role_revoke",
      "login",
      "logout",
      "auto_logoff",
      "pin_failure",
      "master_read",
      "login_email_change",
    ]) {
      expect(AUDIT_ACTIONS).toContain(action);
    }
  });
  it("the action set is pinned exactly (a silent add or drop fails here)", () => {
    expect([...AUDIT_ACTIONS]).toEqual([
      "create",
      "update",
      "deactivate",
      "pin_issue",
      "pin_reset",
      "role_assign",
      "role_revoke",
      "login",
      "logout",
      "auto_logoff",
      "pin_failure",
      "audit_log_read",
      "audit_log_export",
      "master_read",
      "login_issue",
      "login_link_issue",
      "login_reconcile",
      "session_revoke",
      "invite_send",
      "login_email_change",
    ]);
  });
  it("the PIN hash is redacted and the system actor is the nil uuid", () => {
    expect(AUDIT_REDACTED_COLUMNS.credential).toEqual(["pin_hash"]);
    expect(SYSTEM_ACTOR_ID).toBe("00000000-0000-0000-0000-000000000000");
  });
});
