/**
 * CR-ORG-CONTRACT-003 — the clean-up changes NOTHING a consumer can import (the lane's
 * additive-only rule): the new shared helper stays internal, the merged private read helpers are
 * not exported, every name and subpath exported before is still exported, and the package version
 * moves forward while the exported ORG_CONTRACT_VERSION is left alone (carried debt C is its own
 * change; that change, not this one, may revise the AC-6 constant check below).
 */
import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import * as root from "../../src/index";
import * as attribution from "../../src/auth/station-attribution";
import * as personRead from "../../src/identity/person-read";

/** Internal names that must never become importable by a consumer. */
const INTERNAL_NAMES = [
  "validUuids",
  "UUID_RE",
  "escapeLike",
  "readPersonById",
  "readPersonsByIds",
  "personSelect",
  "toPerson",
];

/** Every runtime name the root barrel exported at v0.11.0 (src/index.ts). */
const ROOT_BEFORE = [
  "ORG_CONTRACT_VERSION",
  "configureOrgContract",
  "resetOrgContractConfig",
  "assertMastersModeSafe",
  "withTransaction",
  "APP_CODES",
  "ConsumptionContractNotImplemented",
  "ForbiddenScopeError",
  "MASTER_READ_SCOPE",
  "appMayReadMaster",
  "STUB_MASTERS",
  "resolveIdentity",
  "readMaster",
  "listConsumingApps",
  "resolveApp",
  "assertActiveApp",
  "UnknownAppError",
  "findPersonById",
  "findPersonsByIds",
  "findPersonByEmail",
  "findPersonByLogin",
  "findActivePersonByEmail",
  "listPersons",
  "PersonEmailNotVisibleError",
  "LIST_PERSONS_MIN_QUERY",
  "LIST_PERSONS_DEFAULT_LIMIT",
  "LIST_PERSONS_MAX_LIMIT",
  "pagePersonsByIds",
  "PAGE_PERSONS_MAX_LIMIT",
  "getPersonAccessStatus",
  "getPersonAccessStatuses",
  "findActivePinCandidatesForLookup",
  "issueActivePin",
  "issueOrResetPin",
  "revokeActivePin",
  "getCredentialStatus",
  "getCredentialStatuses",
  "PIN_BCRYPT_COST",
  "PIN_LENGTH",
  "pinLockoutThreshold",
  "pinLockoutWindowMin",
  "validatePinStrength",
  "isTrivialPin",
  "hashPin",
  "verifyPin",
  "computePinLookup",
  "isPinLocked",
  "registerFailedAttempt",
  "authenticateStationPin",
  "endOpenSessionsAtStation",
  "logoutStationSession",
  "mintStationToken",
  "verifyStationToken",
  "STATION_SESSION_MARKER",
  "generatePairingCode",
  "hashPairingCode",
  "PAIRING_CODE_LENGTH",
  "resolveOpenStationSession",
  "CAPTURE_MESSAGE_PREFIX",
  "CAPTURE_GRACE_MAX_MINUTES",
  "CAPTURE_REFUSAL_CODES",
  "canonicalJson",
  "captureMessage",
  "signCapture",
  "verifyCaptureDeviceSignature",
  "decideCaptureAcceptance",
  "DRAIN_SESSION_MARKER",
  "DRAIN_SESSION_CONFINED",
  "DRAIN_SESSION_MAX_SECONDS",
  "verifySignedCapture",
  "mintDrainSession",
  "verifyDrainSession",
  "isDrainSession",
  "drainSessionDbClaims",
  "AUDIT_APP_CODES",
  "AUDIT_ACTIONS",
  "AUDIT_OUTCOMES",
  "AUDIT_DENY_LAYERS",
  "AUDIT_REDACTED_COLUMNS",
  "AUDIT_SESSION_VARS",
  "SYSTEM_ACTOR_ID",
  "beginAppAudit",
  "writeAppAudit",
  "readCentralMasterIdentities",
  "foldCentralIdentity",
  "overlayCentralPicker",
  "findEstateStations",
  "listEstateStations",
];

/** Every runtime name the ./person-read subpath exported at v0.11.0. */
const PERSON_READ_BEFORE = [
  "PersonEmailNotVisibleError",
  "listPersons",
  "LIST_PERSONS_MIN_QUERY",
  "LIST_PERSONS_DEFAULT_LIMIT",
  "LIST_PERSONS_MAX_LIMIT",
  "findPersonById",
  "findPersonsByIds",
  "findPersonByEmail",
  "findPersonByLogin",
  "findActivePersonByEmail",
  "findPersonByAuthId",
  "findPersonsByAuthIds",
  "findPersonByIdNoEmail",
  "findPersonsByIdsNoEmail",
  "PAGE_PERSONS_MAX_LIMIT",
  "pagePersonsByIds",
];

/** Every subpath in package.json "exports" at v0.11.0. */
const PACKAGE_EXPORTS_BEFORE = [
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
  exports: Record<string, { types: string; default: string }>;
}

function readPackage(): PackageJson {
  const text = readFileSync(new URL("../../package.json", import.meta.url), "utf8");
  return JSON.parse(text) as PackageJson;
}

function exportNames(ns: object): string[] {
  return Object.keys(ns).filter((name) => name !== "__esModule");
}

function versionAtLeast(version: string, min: readonly [number, number, number]): boolean {
  const parts = version.split(".").map((n) => Number.parseInt(n, 10));
  for (let i = 0; i < 3; i += 1) {
    const have = parts[i] ?? 0;
    const need = min[i]!;
    if (have !== need) {
      return have > need;
    }
  }
  return true;
}

describe("CR-ORG-CONTRACT-003 AC-5 — the export surface is unchanged", () => {
  it("AC-5 the package root still exports every name it exported before", () => {
    expect(exportNames(root)).toEqual(expect.arrayContaining(ROOT_BEFORE));
  });

  it("AC-5 ./person-read still exports every read, the two twin pairs as separate names", () => {
    expect(exportNames(personRead)).toEqual(expect.arrayContaining(PERSON_READ_BEFORE));
    expect(typeof personRead.findPersonById).toBe("function");
    expect(typeof personRead.findPersonByIdNoEmail).toBe("function");
    expect(typeof personRead.findPersonsByIds).toBe("function");
    expect(typeof personRead.findPersonsByIdsNoEmail).toBe("function");
  });

  it("AC-5 ./station-attribution still exports resolveOpenStationSession", () => {
    expect(exportNames(attribution)).toContain("resolveOpenStationSession");
    expect(typeof attribution.resolveOpenStationSession).toBe("function");
  });

  it("AC-5 no internal helper is importable from the root, ./person-read or ./station-attribution", () => {
    for (const ns of [root, personRead, attribution]) {
      for (const name of INTERNAL_NAMES) {
        expect(exportNames(ns)).not.toContain(name);
      }
    }
  });

  it("AC-5 package.json keeps every subpath and never exposes the internal person-shared file", () => {
    const pkg = readPackage();
    expect(Object.keys(pkg.exports)).toEqual(expect.arrayContaining(PACKAGE_EXPORTS_BEFORE));
    for (const target of Object.values(pkg.exports)) {
      expect(target.types).not.toContain("person-shared");
      expect(target.default).not.toContain("person-shared");
    }
  });
});

describe("CR-ORG-CONTRACT-003 AC-6 — version", () => {
  it("AC-6 the package version moves forward past 0.11.0 (a patch release for the tidy-up)", () => {
    expect(versionAtLeast(readPackage().version, [0, 11, 1])).toBe(true);
  });

  it("AC-6 the exported ORG_CONTRACT_VERSION is not touched by this clean-up", () => {
    expect(root.ORG_CONTRACT_VERSION).toBe("0.4.2");
  });
});
