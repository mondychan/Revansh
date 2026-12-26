import { input, NO_INPUT } from "@gamerr/kit";
import { playMatch, setup } from "@gamerr/kit/testing";
import { describe, expect, it } from "vitest";
import game from "./index.ts";
import { create, soloOutcome, step } from "./sim.ts";

describe("Creature Clash", () => {
  it("locks a valid choice and ignores stale picks", () => {
    const s = create(setup(2));
    const pick = (id: string, value: number) => input({ actions: [{ type: "choice", id, value }] });
    step(s, [pick("old", 1), pick("pick1", 2)], () => {});
    expect(s.fighters[0]!.kind).toBe(-1);
    expect(s.fighters[1]!.kind).toBe(2);
    step(s, [pick("pick1", 7), pick("pick1", 0)], () => {});
    expect(s.fighters[0]!.kind).toBe(-1);
    expect(s.fighters[1]!.kind).toBe(2);
  });
  it("holds an attack to fire and gives the crab a temporary shield", () => {
    const s = create(setup(2));
    s.phase = "fight";
    const [a, b] = s.fighters;
    Object.assign(a!, { kind: 0, x: 0, y: 0 });
    Object.assign(b!, { kind: 2, x: 160, y: 0 });
    step(s, [input({ a: true }), input({ pressedB: true })], () => {});
    expect(s.shots.length).toBe(1);
    for (let i = 0; i < 40; i++) step(s, [], () => {});
    expect(b!.hp).toBe(100);
    expect(b!.shield).toBeGreaterThan(0);
    for (let i = 0; i < 95; i++) step(s, [NO_INPUT, input({ pressedB: true })], () => {});
    expect(b!.shield).toBe(0);
  });
  it("solo needs to defeat the wild creatures", () => {
    const s = create(setup(1));
    s.phase = "fight";
    expect(s.fighters.length).toBeGreaterThan(1);
    for (const p of s.fighters) if (p.seat < 0) p.hp = 0;
    step(s, [], () => {});
    expect(s.phase).toBe("break");
    for (let i = 0; i < 150; i++) step(s, [], () => {});
    expect(soloOutcome(s)?.won).toBe(true);
  });
  it("bots attack and resolve a round", () => {
    const r = playMatch(game, { setup: setup(4) });
    expect(r.events.get("shot")).toBeGreaterThan(0);
    expect(r.result).toHaveLength(4);
  });
});
it.each([false, true])("applies simultaneous gusts before elimination, reverse %s", (reverse) => {
  const s = create(setup(2));
  s.phase = "fight";
  s.ticks = 1;
  const [a, b] = s.fighters;
  Object.assign(a!, { kind: 1, x: -100, y: 0, hp: 20, damage: 5 });
  Object.assign(b!, { kind: 1, x: 100, y: 0, hp: 20 });
  if (reverse) s.fighters.reverse();
  const gust = input({ pressedB: true });
  step(s, [gust, gust], () => {});
  expect(a!.hp).toBe(0);
  expect(b!.hp).toBe(0);
  expect(a!.x).toBeLessThan(-100);
  expect(b!.x).toBeGreaterThan(100);
  expect(s.winner).toBe(a!.seat);
});
it("fires a single ring and applies the cooldown", () => {
  const s = create(setup(2));
  s.phase = "fight";
  s.ticks = 3000;
  Object.assign(s.fighters[0]!, { kind: 0, x: 0, y: 0 });
  const flare = input({ pressedB: true });
  step(s, [flare], () => {});
  expect(s.shots).toHaveLength(12);
  step(s, [flare], () => {});
  expect(s.shots).toHaveLength(12);
});
it.each([false, true])("gives only the nearest player a heart, reverse %s", (reverse) => {
  const s = create(setup(2));
  s.phase = "fight";
  s.ticks = 3000;
  const [a, b] = s.fighters;
  Object.assign(a!, { x: 20, y: 0, hp: 50 });
  Object.assign(b!, { x: 4, y: 0, hp: 50 });
  s.items = [{ heart: true, x: 0, y: 0 }];
  if (reverse) s.fighters.reverse();
  step(s, [], () => {});
  expect(b!.hp).toBe(80);
  expect(a!.hp).toBe(50);
  expect(s.items).toHaveLength(0);
});
it("lightning expires and mist damages outside fighters", () => {
  const s = create(setup(2));
  s.phase = "fight";
  s.ticks = 3000;
  const [a, b] = s.fighters;
  Object.assign(a!, { x: 0, y: 0, kind: 1 });
  Object.assign(b!, { x: 820, y: 350, kind: 2 });
  s.items = [{ heart: false, x: 0, y: 0 }];
  step(s, [], () => {});
  step(s, [input({ a: true })], () => {});
  expect(a!.fire).toBe(16);
  for (let i = 0; i < 270; i++) step(s, [], () => {});
  expect(a!.boost).toBe(0);
  expect(b!.hp).toBeLessThan(100);
  expect(a!.hp).toBe(100);
});
it("offers the same three choices before switching to the pad, then spectating", () => {
  const s = create(setup(2));
  expect(game.controls(s, 0, "cs")).toMatchObject({ kind: "choices", id: "pick1" });
  for (let i = 0; i < 420; i++) step(s, [], () => {});
  expect(game.controls(s, 0, "cs")).toMatchObject({ kind: "pad" });
  s.fighters[0]!.hp = 0;
  expect(game.controls(s, 0, "hr")).toMatchObject({ kind: "wait" });
});
