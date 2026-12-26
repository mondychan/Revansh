import { input, NO_INPUT } from "@gamerr/kit";
import { playMatch, setup } from "@gamerr/kit/testing";
import { describe, expect, it } from "vitest";
import game from "./index.ts";
import { create, result, soloOutcome, step } from "./sim.ts";

describe("Egg Heist", () => {
  it("heavy eggs slow runners and a dash cracks a heavy load", () => {
    const s = create(setup(2));
    const [a, b] = s.players;
    a!.load = 5;
    step(s, [input({ x: 1 }), input({ x: 1 })], () => {});
    expect(a!.vx).toBeLessThan(b!.vx);
    step(s, [input({ x: 1, pressedA: true })], () => {});
    expect(a!.load).toBe(0);
    expect(a!.dash).toBeGreaterThan(0);
  });
  it.each([false, true])("awards a contested egg by distance, reversed %s", (reverse) => {
    const s = create(setup(2));
    const [a, b] = s.players;
    Object.assign(a!, { x: 0, y: 0 });
    Object.assign(b!, { x: 10, y: 0 });
    if (reverse) s.players.reverse();
    s.eggs = [{ x: 9, y: 0, value: 3 }];
    step(s, [], () => {});
    expect(b!.load).toBe(3);
    expect(a!.load).toBe(0);
  });
  it("deposits on the final tick, hatches a helper and finishes solo", () => {
    const s = create(setup(1));
    const p = s.players[0]!;
    p.delivered = 2;
    p.load = 3;
    p.score = s.goal - 3;
    s.ticks = 1;
    step(s, [], () => {});
    expect(p.helpers).toBe(1);
    expect(result(s)?.[0]?.score).toBe(s.goal);
    expect(soloOutcome(s)?.won).toBe(true);
  });
  it("steals only one egg and protects the nest during recovery", () => {
    const s = create(setup(3));
    const [a, b, c] = s.players;
    b!.score = 8;
    Object.assign(a!, b!.home);
    Object.assign(c!, b!.home);
    a!.x += 5;
    c!.x += 10;
    const steal = input({ pressedB: true });
    step(s, [steal, NO_INPUT, steal], () => {});
    expect(a!.load).toBe(1);
    expect(b!.score).toBe(7);
    step(s, [NO_INPUT, NO_INPUT, steal], () => {});
    expect(c!.load).toBe(0);
  });
  it("bots deliver, hatch, and score more on hard than easy", () => {
    const score = (skill: "hard" | "easy") => playMatch(game, { setup: setup(1, 31), skill }).result![0]!.score;
    expect(score("hard")).toBeGreaterThan(score("easy"));
  });
});
it("guards heavy eggs for one second, then requires a recharge", () => {
  const s = create(setup(1));
  const p = s.players[0]!;
  Object.assign(p, { x: 0, y: 0, load: 5 });
  s.eggs = [];
  step(s, [input({ x: 1, pressedA: true, pressedB: true })], () => {});
  expect(p.load).toBe(5);
  for (let i = 0; i < 110; i++) step(s, [], () => {});
  step(s, [input({ x: 1, pressedA: true, pressedB: true })], () => {});
  expect(p.load).toBe(0);
});
it("breaks score ties by earlier delivery, independent of seat order", () => {
  const s = create(setup(2));
  s.ticks = 0;
  s.players[1]!.last = 500;
  s.players[0]!.last = 100;
  for (const reverse of [false, true]) {
    if (reverse) s.players.reverse();
    expect(result(s)?.[0]?.seat).toBe(1);
  }
  expect(soloOutcome(s)).toBeNull();
});
it("gives a chick extra reach and only picks up a single egg", () => {
  const s = create(setup(1));
  const p = s.players[0]!;
  Object.assign(p, { x: 0, y: 0 });
  s.eggs = [
    { x: 45, y: 0, value: 5 },
    { x: 41, y: 0, value: 1 },
  ];
  step(s, [], () => {});
  expect(p.load).toBe(0);
  p.helpers = 1;
  step(s, [], () => {});
  expect(p.load).toBe(5);
  expect(s.eggs[1]!.value).toBe(1);
});
it("maps nests and three solo star thresholds to phone feedback and outcomes", () => {
  const s = create(setup(1));
  expect(soloOutcome(s)).toBeNull();
  const p = s.players[0]!;
  p.load = 5;
  expect(game.controls(s, p.seat, "cs")).toMatchObject({ kind: "pad", a: "Praskne!", b: "Chránit" });
  s.ticks = 0;
  for (const [k, n] of [0, 40, 50, 60].entries()) {
    p.score = n;
    expect(soloOutcome(s)?.stars).toBe(k);
  }
});
