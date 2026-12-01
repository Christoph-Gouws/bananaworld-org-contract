/**
 * @bananaworld/org-contract — THE single shared consumption contract for the Bananaworld
 * estate's central org layer (Org Admin EPIC-008-M005, DECISION-GATE-013).
 *
 * FROZEN (AG-ADR-010): API-IDENT-001 (`resolveIdentity`) + API-MASTER-001 (`readMaster`)
 * are the stable shapes every consumer integrates against. From M005 the freeze
 * discipline lives on this package's PINNED VERSION (git+https, full commit SHA): a shape
 * change is a deliberate version bump every consumer adopts by PR, never a drift.
 *
 * Configure once at app startup (see config.ts): the package never reads process.env.
 */

/** The package version, exported for consumer logging/diagnostics. Introduced at 0.1.1 —
 *  the M005 AC-3 upgrade rehearsal. 0.2.0 = the Org Admin EPIC-008-M006 chassis release:
 *  the never-emitted `cutover_*` audit actions are RETIRED, and the legal-entity read
 *  surface gains the re-homed business fields (functional_currency, default_language,
 *  registration_no, tax_no — additive; org-admin migration #21 extends the boundary view
 *  in lockstep). 0.4.0 = the Org Admin EPIC-008-M007 release: `listPersons` — the first
 *  list-MANY central-person read (search-first + capped + active-only), backing the
 *  "add a person to an app" directory picker in DC + CRM. 0.4.1 = the Org Admin
 *  EPIC-008-M007 §E release: the `legal_entity` + `farm` master reads gain a by-own-`id`
 *  filter — an indexed single-row read backing DC's read-only central-master detail view
 *  (replaces an O(N) read-all-then-find). Additive allow-list key; no shape change to any
 *  frozen API. 0.4.2 = Manga Verde registered as a consuming app (EPIC-001-M-04,
 *  DECISION-080): `mv` joins APP_CODES + AUDIT_APP_CODES + the master-read scope matrix
 *  (`legal_entity`, `site`). Additive registry keys; no shape change to any frozen API.
 *  Requires the matching `org.app` row + CHECK supersets in org-admin. */
export const ORG_CONTRACT_VERSION = "0.4.2";

// Configuration (injected — never process.env)
export {
  configureOrgContract,
  resetOrgContractConfig,
  assertMastersModeSafe,
  type OrgContractConfig,
  type MastersMode,
} from "./config";

// The minimal pg surface + the safe transaction helper
export { type Queryable } from "./queryable";
export { withTransaction } from "./db/tx";

// Value sets (lockstep with the DB CHECKs)
export { APP_CODES, type AppCode } from "./value-sets";

// The frozen consumption contract (API-IDENT-001 / API-MASTER-001)
export {
  type IdentitySelector,
  type IdentityResolveRequest,
  type IdentityResolveResult,
  type MasterName,
  type MasterReadRequest,
  type MasterReadResult,
  type MasterRow,
  ConsumptionContractNotImplemented,
  ForbiddenScopeError,
} from "./contract/types";
export { MASTER_READ_SCOPE, appMayReadMaster } from "./contract/scope";
export { STUB_MASTERS } from "./contract/stub-masters";
export { resolveIdentity } from "./contract/resolver";
export { readMaster } from "./contract/master-read";

// The consuming-app registry (org.app)
export {
  listConsumingApps,
  resolveApp,
  assertActiveApp,
  UnknownAppError,
  type ConsumingApp,
} from "./registry/apps";

// Central identity reads (org.person). The auth-id reads (findPersonByAuthId,
// findPersonsByAuthIds) remain available via the "./person-read" subpath, as before.
export {
  findPersonById,
  findPersonsByIds,
  findPersonByEmail,
  findPersonByLogin,
  findActivePersonByEmail,
  listPersons,
  PersonEmailNotVisibleError,
  LIST_PERSONS_MIN_QUERY,
  LIST_PERSONS_DEFAULT_LIMIT,
  LIST_PERSONS_MAX_LIMIT,
  pagePersonsByIds,
  PAGE_PERSONS_MAX_LIMIT,
  type CentralPerson,
  type PersonSummary,
  type ListPersonsOptions,
  type PagePersonsOptions,
  type PagedPerson,
  type PersonPage,
} from "./identity/person-read";

// The person ACCESS-STATUS read (v0.8.0) — "does this person have a login / a PIN, and are
// they active?" Read-only and identity-only; provisioning stays in Org Admin (strategy
// Rule 2). Backs the Login/PIN status chips on every app's user-admin screen (Rule 1).
export {
  getPersonAccessStatus,
  getPersonAccessStatuses,
  type PersonAccessStatus,
} from "./identity/access-status";

// Credential store (org.credential) — the login half + the issuance half
export {
  findActivePinCandidatesForLookup,
  issueActivePin,
  issueOrResetPin,
  revokeActivePin,
  getCredentialStatus,
  getCredentialStatuses,
  type PinCandidate,
  type IssuePinInput,
  type CredentialStatus,
} from "./identity/credential-repo";

// The station-PIN auth flow (SEC-CRED-001 / SEC-AUTH-003 / DECISION-IMPL-005)
export {
  PIN_BCRYPT_COST,
  PIN_LENGTH,
  pinLockoutThreshold,
  pinLockoutWindowMin,
  validatePinStrength,
  isTrivialPin,
  hashPin,
  verifyPin,
  computePinLookup,
  isPinLocked,
  registerFailedAttempt,
  type PinStrengthResult,
  type PinLockoutState,
  type NextFailureState,
} from "./auth/pin";
export {
  authenticateStationPin,
  type StationPinRequest,
  type StationPinIdentity,
  type StationPinResult,
  type StationPinOptions,
} from "./auth/station-pin";
export { endOpenSessionsAtStation, logoutStationSession } from "./auth/station-session";
export {
  mintStationToken,
  verifyStationToken,
  STATION_SESSION_MARKER,
  type MintStationTokenInput,
  type MintedStationToken,
  type StationTokenClaims,
} from "./auth/station-token";
export {
  generatePairingCode,
  hashPairingCode,
  PAIRING_CODE_LENGTH,
  type GeneratedPairingCode,
} from "./auth/station-pairing";
export { resolveOpenStationSession, type OpenStationSession } from "./auth/station-attribution";

// Device-key signed offline capture + the confined drain session (v0.9.0, CR-ORG-CONTRACT-002;
// TA-OFF-008 / STI-DEV-005 / API-OFF-001). The device-side format is also importable on its own,
// browser-safe, via the "./signed-capture" subpath. The package holds the shared rules and the
// credential; the device list, token record and drain endpoint stay with the host.
export {
  CAPTURE_MESSAGE_PREFIX,
  CAPTURE_GRACE_MAX_MINUTES,
  CAPTURE_REFUSAL_CODES,
  canonicalJson,
  captureMessage,
  signCapture,
  verifyCaptureDeviceSignature,
  decideCaptureAcceptance,
  type CanonicalJson,
  type CaptureEnvelope,
  type CaptureTokenRecord,
  type AcceptedCapture,
  type CaptureAcceptance,
  type CaptureRefusalCode,
  type DecideCaptureAcceptanceInput,
} from "./capture/signed-capture";
export {
  DRAIN_SESSION_MARKER,
  DRAIN_SESSION_CONFINED,
  DRAIN_SESSION_MAX_SECONDS,
  verifySignedCapture,
  mintDrainSession,
  verifyDrainSession,
  isDrainSession,
  drainSessionDbClaims,
  type CaptureDevice,
  type VerifiedCapture,
  type VerifyCaptureResult,
  type MintDrainSessionInput,
  type DrainSessionClaims,
} from "./capture/drain-session";

// The estate audit standard + the app-path writer (org.audit_write_app)
export {
  AUDIT_APP_CODES,
  AUDIT_ACTIONS,
  AUDIT_OUTCOMES,
  AUDIT_DENY_LAYERS,
  AUDIT_REDACTED_COLUMNS,
  AUDIT_SESSION_VARS,
  SYSTEM_ACTOR_ID,
  type AuditAppCode,
  type AuditAction,
  type AuditOutcome,
  type AuditDenyLayer,
} from "./audit/standard";
export { beginAppAudit, writeAppAudit, type AppAuditInput } from "./audit/app-writer";

// UUID-keyed central-master overlay helpers (the M004 link-key doctrine)
export {
  readCentralMasterIdentities,
  foldCentralIdentity,
  overlayCentralPicker,
  type CentralMasterKind,
  type CentralMasterIdentity,
  type FoldedIdentity,
} from "./masters/overlay";

// The Estate Station Directory read (org.v_estate_station)
export {
  findEstateStations,
  listEstateStations,
  type EstateStation,
  type DirectoryLookup,
} from "./stations/directory";
