import { input, NO_INPUT } from "@gamerr/kit";
import { playMatch, setup } from "@gamerr/kit/testing";
import { expect, it } from "vitest";
import game from "./index.ts";
import { create, exit, soloOutcome, step } from "./sim.ts";

const noop = () => {};
it("allows a solo thief to escape carrying a jewel on the last tick", () => {
  const s = create(setup(1)),
    p = s.players[0]!;
  Object.assign(p, s.jewels[0]!);
  step(s, [input({ a: true })], noop);
  expect(s.loot).toBe(1);
  Object.assign(p, exit);
  s.left = 1;
  step(s, [NO_INPUT], noop);
  expect(soloOutcome(s)?.won).toBe(true);
});
it("solo loses against a timeout or security", () => {
  const s = create(setup(1));
  s.left = 1;
  step(s, [NO_INPUT], noop);
  expect(soloOutcome(s)?.won).toBe(false);
  const t = create(setup(1));
  Object.assign(t.players[0]!, t.drone);
  step(t, [NO_INPUT], noop);
  expect(soloOutcome(t)?.won).toBe(false);
});
it("rotates the thief after a capture and awards the closest guard", () => {
  const s = create(setup(3));
  const [a, b, c] = s.players;
  b!.x = a!.x + 38;
  b!.y = a!.y;
  c!.x = a!.x + 28;
  c!.y = a!.y;
  step(s, Array(8).fill(input({ a: true })), noop);
  expect(c!.score).toBeGreaterThan(b!.score);
  for (let i = 0; i < 121; i++) step(s, [], noop);
  expect(s.thief).toBe(b!.seat);
});
it("lets guards set a single trap that raises an alarm and slows the thief", () => {
  const s = create(setup(2)),
    [p, g] = s.players;
  const u = Array(8).fill(NO_INPUT);
  u[g!.seat] = input({ pressedB: true });
  g!.x = 500;
  step(s, u, noop);
  step(s, u, noop);
  expect(s.traps.length).toBe(1);
  p!.x = g!.x;
  p!.y = g!.y;
  step(s, [], noop);
  expect(s.alarm).toBeGreaterThan(0);
  expect(s.slow).toBeGreaterThan(0);
  expect(s.traps).toHaveLength(0);
});
it("requires the thief to open a closed door", () => {
  const s = create(setup(2));
  const p = s.players[0]!,
    door = s.doors[0]!;
  p.x = door.x - 23;
  p.y = door.y;
  step(s, Array(8).fill(input({ x: 1 })), noop);
  expect(p.x).toBe(door.x - 23);
  step(s, Array(8).fill(input({ x: 1, a: true })), noop);
  expect(door.open).toBeGreaterThan(0);
});
it("hides from sensors until the cloak expires", () => {
  const s = create(setup(1));
  const p = s.players[0]!;
  p.x = -100;
  p.y = 0;
  step(s, [input({ pressedB: true })], noop);
  expect(s.alarm).toBe(0);
  for (let i = 0; i < 125; i++) step(s, [NO_INPUT], noop);
  expect(s.alarm).toBeGreaterThan(0);
});
it("hard bots can escape alone", () => {
  expect(playMatch(game, { setup: setup(1), skill: "hard" }).events.get("escape")).toBe(1);
});

it("a stolen jewel recharges the cloak and escape beats a simultaneous tag", () => {
  const s = create(setup(2));
  const [p, g] = s.players;
  p!.wait = 200;
  Object.assign(p!, s.jewels[0]!);
  step(s, Array(8).fill(input({ a: true })), noop);
  expect(p!.wait).toBe(0);
  Object.assign(p!, exit);
  Object.assign(g!, exit);
  step(s, Array(8).fill(input({ a: true })), noop);
  expect(s.escaped).toBe(true);
  expect(p!.score).toBe(6);
  expect(g!.score).toBe(0);
});
it("hard thieves route around guards and escape more often than easy ones", () => {
  const escapes = (skill: "easy" | "hard") => playMatch(game, { setup: setup(4, 8), skill }).events.get("escape") ?? 0;
  expect(escapes("hard")).toBeGreaterThan(escapes("easy"));
});

it("guards can raise the alarm and temporarily lock clear doors", () => {
  const s = create(setup(2)),
    g = s.players[1]!,
    d = s.doors[0]!;
  const u = Array(8).fill(NO_INPUT);
  u[g.seat] = input({ pressedB: true, a: true });
  step(s, u, noop);
  expect(s.alarm).toBe(180);
  Object.assign(g, { wait: 0, x: d.x + 40, y: d.y });
  d.open = 90;
  step(s, u, noop);
  expect(d.lock).toBe(90);
  expect(d.open).toBe(0);
  for (let i = 0; i < 90; i++) step(s, u, noop);
  expect(d.open).toBeGreaterThan(0);
});
