import { input, NO_INPUT } from "@gamerr/kit";
import { playMatch, setup } from "@gamerr/kit/testing";
import { expect, it } from "vitest";
import game from "./index.ts";
import { create, RULES, shore, step } from "./sim.ts";

const quiet = () => {};
it("a jump clears a reef that blocks a running player", () => {
  for (const jumping of [true, false]) {
    const s = create(setup(1));
    const p = s.players[0]!,
      r = s.reefs[0]!;
    p.x = r.x - 0.6;
    p.y = r.gap > 6 ? 1 : 11;
    for (let i = 0; i < 34; i++) step(s, [input({ x: 1, pressedA: jumping && i === 0 })], quiet);
    expect(p.x > r.x).toBe(jumping);
  }
});
it("two runners can pick up the same pearl in either order, once per runner", () => {
  for (const reversed of [true, false]) {
    const s = create(setup(2));
    if (reversed) s.players.reverse();
    for (const p of s.players) Object.assign(p, s.pearls[0]);
    step(s, [], quiet);
    step(s, [], quiet);
    expect(s.players.map((p) => p.bag)).toEqual([1, 1]);
  }
});
it("banks loot only on the summit, including the last tick", () => {
  const s = create(setup(2));
  s.tick = RULES.ticks - 1;
  const [a, b] = s.players;
  Object.assign(a!, { x: 29, y: s.summit, bag: 3 });
  b!.bag = 3;
  step(s, [NO_INPUT], quiet);
  expect(a!.score).toBeGreaterThan(3);
  expect(b!.score).toBe(0);
  expect(shore(s)).toBeGreaterThan(20);
});
it("a rope gives a nearby runner speed and has a cooldown", () => {
  const s = create(setup(2));
  const [a, b] = s.players;
  b!.y = a!.y;
  step(s, [input({ pressedB: true })], quiet);
  expect(b!.boost).toBeGreaterThan(0);
  const left = a!.wait;
  step(s, [input({ pressedB: true })], quiet);
  expect(a!.wait).toBeLessThan(left);
});
it("solo requires an escape, and skilled runners reach safety", () => {
  expect(playMatch(game, { setup: { ...setup(1), seats: [{ id: 0, name: "A", bot: false }] } }).outcome?.won).toBe(
    false,
  );
  for (let seed = 1; seed <= 8; seed++)
    expect(playMatch(game, { setup: setup(1, seed), skill: "hard" }).outcome?.won).toBe(true);
});
it("blocks a runner once regardless of seat order", () => {
  function race(reverse: boolean) {
    const s = create(setup(3));
    s.players.forEach((p, i) => {
      p.x = 1 + i * 0.25;
      p.y = 5;
    });
    if (reverse) s.players.reverse();
    step(s, [input({ x: 1 })], quiet);
    return s.players.find((p) => p.seat === 0)!.x;
  }
  expect(race(true)).toBeCloseTo(1 + (RULES.speed / 60) * 0.3);
  expect(race(false)).toBe(race(true));
});

it("separates all eight runners at the starting line", () => {
  const s = create(setup(8));
  const lanes = s.players.map((p) => p.y).sort((a, b) => a - b);
  for (let i = 1; i < lanes.length; i++) expect(lanes[i]! - lanes[i - 1]!).toBeGreaterThan(1.2);
});
