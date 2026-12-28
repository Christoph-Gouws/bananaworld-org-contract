/**
 * Version floors for the test tools. Releases below these carry critical or high security
 * advisories. Reads the lockfile rather than the audit service, so the result only changes when
 * the repository does.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const lockfile = readFileSync(new URL("../../pnpm-lock.yaml", import.meta.url), "utf8");

/** Every version of `name` the lockfile holds, as [major, minor, patch]. */
function lockedVersions(name: string): number[][] {
  const entry = new RegExp(`^  '?${name}@(\\d+)\\.(\\d+)\\.(\\d+)`, "gm");
  return [...lockfile.matchAll(entry)].map((m) => m.slice(1, 4).map(Number));
}

describe("locked tool versions", () => {
  it.each([
    { name: "vitest", major: 4, minor: 1, patch: 12 },
    { name: "vite", major: 7, minor: 3, patch: 8 },
  ])("holds no $name older than its safe floor or on another major", (floor) => {
    const versions = lockedVersions(floor.name);

    expect(versions.length).toBeGreaterThan(0);
    for (const [major, minor, patch] of versions) {
      expect(major).toBe(floor.major);
      const atLeastFloor = minor! > floor.minor || (minor === floor.minor && patch! >= floor.patch);
      expect(atLeastFloor, `${floor.name}@${major}.${minor}.${patch}`).toBe(true);
    }
  });
});
