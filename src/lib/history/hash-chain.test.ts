import { describe, expect, it } from "vitest";
import { canonicalJson } from "./canonical-json";
import { computeEventHash, GENESIS_HASH, shortHash, verifyEventChain, type HashedEventFields, type StoredEvent } from "./hash-chain";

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

/** Builds a valid chain the way the store does: each event sealed onto the one before. */
function buildChain(): StoredEvent[] {
  const bodies: HashedEventFields[] = [
    event,
    { ...event, sequence: 2, type: "assign", payload: { custodianName: "Grace Wanjiru", changes: {} }, occurredAt: new Date("2026-12-20T10:00:00.000Z") },
    { ...event, sequence: 3, type: "move", payload: { location: "Kisumu", changes: {} }, occurredAt: new Date("2026-12-20T11:00:00.000Z") },
    { ...event, sequence: 4, type: "verify", payload: { location: "Kisumu", condition: "good", changes: {} }, occurredAt: new Date("2026-12-20T12:00:00.000Z") },
  ];
  const chain: StoredEvent[] = [];
  let prevHash = GENESIS_HASH;
  for (const body of bodies) {
    const hash = computeEventHash(prevHash, body);
    chain.push({ ...body, prevHash, hash });
    prevHash = hash;
  }
  return chain;
}

describe("verifyEventChain", () => {
  it("accepts an untouched chain and reports its head", () => {
    const chain = buildChain();
    expect(verifyEventChain(chain)).toEqual({ ok: true, count: 4, headHash: chain[3].hash });
  });

  it("accepts an empty chain", () => {
    expect(verifyEventChain([])).toEqual({ ok: true, count: 0, headHash: null });
  });

  it("detects an edited payload in any past event", () => {
    for (const index of [0, 1, 2, 3]) {
      const chain = buildChain();
      chain[index] = { ...chain[index], payload: { ...(chain[index].payload as object), tampered: true } };
      expect(verifyEventChain(chain)).toMatchObject({ ok: false, brokenAt: index + 1, problem: "contents" });
    }
  });

  it("detects an edited actor or time", () => {
    const byActor = buildChain();
    byActor[1] = { ...byActor[1], actorId: "someone-else" };
    expect(verifyEventChain(byActor)).toMatchObject({ ok: false, brokenAt: 2 });

    const byTime = buildChain();
    byTime[2] = { ...byTime[2], occurredAt: new Date("2020-01-01T00:00:00.000Z") };
    expect(verifyEventChain(byTime)).toMatchObject({ ok: false, brokenAt: 3 });
  });

  it("detects an edit even when the attacker re-seals the edited event", () => {
    const chain = buildChain();
    const edited = { ...chain[1], payload: { custodianName: "Mallory", changes: {} } };
    chain[1] = { ...edited, hash: computeEventHash(edited.prevHash, edited) };
    // Event 2 now checks out on its own, but event 3 still points at the old seal.
    expect(verifyEventChain(chain)).toMatchObject({ ok: false, brokenAt: 3, problem: "link" });
  });

  it("detects a removed event", () => {
    const chain = buildChain();
    chain.splice(1, 1);
    expect(verifyEventChain(chain)).toMatchObject({ ok: false, brokenAt: 3, problem: "sequence" });
  });

  it("cannot see on its own that the newest events were cut off: compare the reported head hash for that", () => {
    const chain = buildChain();
    expect(verifyEventChain(chain.slice(0, 3))).toEqual({ ok: true, count: 3, headHash: chain[2].hash });
  });
});
