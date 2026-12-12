/**
 * CR-ORG-CONTRACT-003 — the shared person-id rule (src/identity/person-shared.ts). The locked
 * acceptance tests pin it through every read; this file pins the helper on its own so a change to
 * it is caught here first. Internal module: not imported through any package subpath.
 */
import { describe, expect, it } from "vitest";

import { UUID_RE, validUuids } from "../../src/identity/person-shared";

const A = "00000000-0000-0000-0000-00000000000a";
const B = "00000000-0000-0000-0000-00000000000b";

describe("validUuids — the one valid, de-duplicated id-list rule", () => {
  it("drops every malformed id and keeps the well-formed ones", () => {
    expect(validUuids(["", "not-a-uuid", `${A}0`, `{${A}}`, A, "bad", B])).toEqual([A, B]);
  });

  it("removes exact repeats and keeps first-seen order", () => {
    expect(validUuids([B, A, B, A])).toEqual([B, A]);
  });

  it("returns a fresh array and never mutates the input", () => {
    const input = [A, A, "bad"];
    const out = validUuids(input);
    expect(out).toEqual([A]);
    expect(out).not.toBe(input);
    expect(input).toEqual([A, A, "bad"]);
  });

  it("returns an empty array for an empty list", () => {
    expect(validUuids([])).toEqual([]);
  });

  it("agrees with UUID_RE on every element it keeps", () => {
    for (const id of validUuids([A, "x", B, A.toUpperCase()])) {
      expect(UUID_RE.test(id)).toBe(true);
    }
  });
});
