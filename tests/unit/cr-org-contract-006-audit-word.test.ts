/**
 * CR-ORG-CONTRACT-006 — the history word `login_email_change` (XSYS-CONTRACT-003, v0.12.0).
 *
 * Locked acceptance tests, written from the approved plan before any code existed. They prove:
 * the word is in the estate standard (root barrel and the ./standards subpath), appended LAST so
 * the 19 existing words keep their spelling, order and positions; the consumer label
 * "Sign-in email changed" travels with the word (its JSDoc + the README release note); a
 * producer typed on `AuditAction` can record it; and the release is the next minor (0.12.0)
 * with nothing else moved — no export subpath, no other audit set, no ORG_CONTRACT_VERSION.
 */
import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import * as root from "../../src/index";
import type { AppAuditInput, AuditAction } from "../../src/index";
import * as standards from "../../src/standards";

/** The 19 words AUDIT_ACTIONS held at v0.11.1, in order. None may move or change. */
const BEFORE_19 = [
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
] as const;

const WORD = "login_email_change";
const LABEL = "Sign-in email changed";

/** The package export map at v0.11.1. This change adds no subpath and removes none. */
const EXPORT_SUBPATHS = [
  ".",
  "./standards",
  "./config",
  "./queryable",
  "./tx",
  "./pin",
  "./station-pin",
  "./station-session",
  "./station-token",
  "./station-pairing",
  "./station-attribution",
  "./person-read",
  "./access-status",
  "./credential-repo",
  "./registry",
  "./resolver",
  "./master-read",
  "./overlay",
  "./directory",
  "./audit-writer",
  "./signed-capture",
  "./drain-session",
];

interface PackageJson {
  version: string;
  exports: Record<string, unknown>;
}

function readText(relative: string): string {
  return readFileSync(new URL(relative, import.meta.url), "utf8");
}

function readPackage(): PackageJson {
  return JSON.parse(readText("../../package.json")) as PackageJson;
}

describe("CR-ORG-CONTRACT-006 item 1 — the history word is in the estate standard", () => {
  it("T1 AUDIT_ACTIONS contains login_email_change on the root barrel and the ./standards subpath", () => {
    expect(root.AUDIT_ACTIONS).toContain(WORD);
    expect(standards.AUDIT_ACTIONS).toContain(WORD);
    expect(standards.AUDIT_ACTIONS).toBe(root.AUDIT_ACTIONS);
  });

  it("T2 AUDIT_ACTIONS is exactly the 20-word list, in order, with login_email_change last", () => {
    expect([...root.AUDIT_ACTIONS]).toEqual([...BEFORE_19, WORD]);
    expect(root.AUDIT_ACTIONS).toHaveLength(20);
  });

  it("T2 only the exact approved spelling is added (no near-miss word)", () => {
    for (const nearMiss of ["login_email_changed", "email_change", "login_email_update"]) {
      expect(root.AUDIT_ACTIONS).not.toContain(nearMiss);
    }
  });

  it("T3 the 19 existing words keep their spelling, order and positions; no word is duplicated", () => {
    const actions: readonly string[] = root.AUDIT_ACTIONS;
    expect(actions.slice(0, 19)).toEqual([...BEFORE_19]);
    BEFORE_19.forEach((word, index) => {
      expect(actions.indexOf(word)).toBe(index);
    });
    expect(actions.indexOf(WORD)).toBe(19);
    expect(new Set(actions).size).toBe(actions.length);
  });
});

describe("CR-ORG-CONTRACT-006 item 1 — a producer typed on AuditAction can record the word", () => {
  it("T1 AuditAction and the app-path writer input accept login_email_change", () => {
    const action: AuditAction = "login_email_change";
    const input: AppAuditInput = {
      actor: root.SYSTEM_ACTOR_ID,
      appCode: "org",
      action,
      entity: "person",
      entityId: null,
      after: null,
      outcome: "success",
      denyLayer: null,
    };
    expect(input.action).toBe(WORD);
  });
});

describe("CR-ORG-CONTRACT-006 item 2 — the consumer label travels with the word", () => {
  it("T7 the JSDoc on login_email_change in src/audit/standard.ts names the label 'Sign-in email changed'", () => {
    const source = readText("../../src/audit/standard.ts");
    const previous = source.indexOf('"invite_send",');
    const word = source.indexOf(`"${WORD}",`);
    expect(previous).toBeGreaterThan(-1);
    expect(word).toBeGreaterThan(previous);
    expect(source.slice(previous, word)).toContain(LABEL);
  });

  it("T8 the README has a 'Release 0.12.0' section naming the word, its label and CR-ORGADMIN-023", () => {
    const readme = readText("../../README.md");
    const start = readme.search(/^## Release 0\.12\.0\b/m);
    expect(start).toBeGreaterThan(-1);
    const rest = readme.slice(start + 1);
    const next = rest.search(/^## /m);
    const section = next === -1 ? rest : rest.slice(0, next);
    expect(section).toContain(WORD);
    expect(section).toContain(LABEL);
    expect(section).toContain("CR-ORGADMIN-023");
  });
});

describe("CR-ORG-CONTRACT-006 item 4 — the next minor release, additive only", () => {
  it("T9 package.json version is at least 0.12.0 (the next minor after 0.11.1)", () => {
    const [major, minor] = readPackage().version.split(".").map(Number);
    expect(major! > 0 || minor! >= 12).toBe(true);
  });

  it("T10 the package export map is unchanged (no subpath added or removed)", () => {
    expect(Object.keys(readPackage().exports)).toEqual(EXPORT_SUBPATHS);
  });

  it("T10 the other audit sets, the system actor and ORG_CONTRACT_VERSION are unchanged", () => {
    expect([...root.AUDIT_APP_CODES]).toEqual(["dc", "crm", "rms", "mv", "ph", "org"]);
    expect([...root.AUDIT_OUTCOMES]).toEqual(["success", "denied", "failed"]);
    expect([...root.AUDIT_DENY_LAYERS]).toEqual(["middleware", "repository", "rls", "trigger"]);
    expect(root.AUDIT_REDACTED_COLUMNS).toEqual({ credential: ["pin_hash"] });
    expect(standards.AUDIT_SESSION_VARS).toEqual({
      source: "app.audit_source",
      actor: "app.actor_person_id",
      appCode: "app.app_code",
    });
    expect(root.SYSTEM_ACTOR_ID).toBe("00000000-0000-0000-0000-000000000000");
    expect(root.ORG_CONTRACT_VERSION).toBe("0.4.2");
  });
});
