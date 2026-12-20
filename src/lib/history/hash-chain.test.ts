import { describe, expect, it } from "vitest";
import { canonicalJson } from "./canonical-json";
import { computeEventHash, GENESIS_HASH, shortHash, type HashedEventFields } from "./hash-chain";

const event: HashedEventFields = {
  assetId: "AST-000001",
  sequence: 1,
  type: "register",
  payload: { name: "HP EliteBook 840 G10", values: { serial_number: "5CG1234XYZ", ram_gb: 16 } },
  actorId: "6f1c6d0e-0000-4000-8000-000000000001",
  occurredAt: new Date("2026-12-20T09:00:00.000Z"),
};

describe("canonicalJson", () => {
  it("sorts keys at every depth and drops undefined", () => {
    expect(canonicalJson({ b: 1, a: { d: [3, { z: 1, y: 2 }], c: undefined } })).toBe(
      '{"a":{"d":[3,{"y":2,"z":1}]},"b":1}',
    );
  });

  it("does not depend on key insertion order", () => {
    expect(canonicalJson({ x: 1, y: 2 })).toBe(canonicalJson({ y: 2, x: 1 }));
  });

  it("refuses values JSON cannot round-trip", () => {
    expect(() => canonicalJson({ n: Number.NaN })).toThrow(TypeError);
  });
});

describe("computeEventHash", () => {
  it("is a reproducible SHA-256 hex digest", () => {
    const a = computeEventHash(GENESIS_HASH, event);
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(computeEventHash(GENESIS_HASH, { ...event, payload: { values: { ram_gb: 16, serial_number: "5CG1234XYZ" }, name: "HP EliteBook 840 G10" } })).toBe(a);
  });

  it("changes when any hashed field or the previous hash changes", () => {
    const base = computeEventHash(GENESIS_HASH, event);
    expect(computeEventHash("1".repeat(64), event)).not.toBe(base);
    expect(computeEventHash(GENESIS_HASH, { ...event, sequence: 2 })).not.toBe(base);
    expect(computeEventHash(GENESIS_HASH, { ...event, actorId: "someone-else" })).not.toBe(base);
    expect(computeEventHash(GENESIS_HASH, { ...event, occurredAt: new Date("2026-12-20T09:00:00.001Z") })).not.toBe(base);
    expect(computeEventHash(GENESIS_HASH, { ...event, payload: { name: "HP EliteBook 840 G10", values: { serial_number: "5CG1234XYZ", ram_gb: 32 } } })).not.toBe(base);
  });

  it("shortens hashes for display", () => {
    expect(shortHash("abcdef0123456789abcdef0123456789")).toBe("abcdef01…6789");
  });
});
