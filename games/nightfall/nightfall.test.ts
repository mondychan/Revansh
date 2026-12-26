import { input, NO_INPUT } from "@gamerr/kit";
import { playMatch, setup } from "@gamerr/kit/testing";
import { expect, it } from "vitest";
import game from "./index.ts";
import { create, outcome, sites, step } from "./sim.ts";

const noop = () => {};
it("harvests wood at a grove, then erects a barricade at a post only once", () => {
  const s = create(setup(1));
  const p = s.crew[0]!;
  p.x = sites[0]!.x;
  p.y = sites[0]!.y;
  step(s, [input({ a: true })], noop);
  expect(p.wood).toBe(1);
  Object.assign(p, s.walls[0]!);
  step(s, [input({ pressedB: true })], noop);
  expect(s.walls[0]!.hp).toBe(3);
  expect(p.wood).toBe(0);
  step(s, [input({ pressedB: true })], noop);
  expect(s.walls[0]!.hp).toBe(3);
});
it("turns gathered supplies into a flare that hurts every shadow nearby", () => {
  const s = create(setup(1));
  const p = s.crew[0]!;
  p.x = sites[1]!.x;
  p.y = sites[1]!.y;
  step(s, [input({ a: true })], noop);
  expect(p.flares).toBe(1);
  s.night = true;
  s.left = 100;
  s.foes = [0, 1].map((lane) => ({ x: p.x, y: p.y, lane, hp: 3, boss: false, speed: 1 }));
  step(s, [input({ pressedB: true })], noop);
  expect(s.foes).toHaveLength(0);
  expect(p.flares).toBe(0);
});
it("lets the last shot defeat the boss before dawn", () => {
  const s = create(setup(1));
  s.night = true;
  s.left = 1;
  const p = s.crew[0]!;
  s.foes = [{ x: p.x, y: p.y, lane: 1, hp: 1, boss: true, speed: 1 }];
  const late = structuredClone(s);
  step(s, [input({ a: true })], noop);
  step(late, [NO_INPUT], noop);
  expect(outcome(s)?.won).toBe(true);
  expect(outcome(late)?.won).toBe(false);
});
it("protects the beacon with wood and loses when fire runs out", () => {
  const s = create(setup(1));
  s.night = true;
  s.left = 150;
  s.fire = 1;
  const wall = s.walls[0]!;
  wall.hp = 1;
  s.foes = [{ x: wall.x, y: wall.y, lane: 0, hp: 2, boss: false, speed: 3 }];
  step(s, [NO_INPUT], noop);
  expect(wall.hp).toBe(0);
  expect(s.fire).toBe(1);
  for (let i = 0; i < 100; i++) step(s, [NO_INPUT], noop);
  expect(outcome(s)?.won).toBe(false);
});
it("hard crews save the fire more often than easy crews", () => {
  const wins = (skill: "easy" | "hard") =>
    Array.from({ length: 10 }, (_, i) => playMatch(game, { setup: setup(4, i + 1), skill }).outcome?.won).filter(
      Boolean,
    ).length;
  expect(wins("hard")).toBeGreaterThan(wins("easy") + 4);
});
