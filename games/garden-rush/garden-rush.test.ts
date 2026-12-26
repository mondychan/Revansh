import { type Input, input } from "@gamerr/kit";
import { playMatch, setup } from "@gamerr/kit/testing";
import { expect, it } from "vitest";
import game from "./index.ts";
import { create, result, type State, soloOutcome, step } from "./sim.ts";

const a = input({ pressedA: true }),
  b = input({ pressedB: true });
function tick(s: State, ...controls: Input[]) {
  step(s, controls, () => {});
}
it("plants, waters, harvests and sells, including the last frame", () => {
  const s = create(setup(1));
  const p = s.players[0]!,
    bed = p.beds[0]!;
  tick(s, a);
  expect(bed.crop).toBe(1);
  tick(s, a);
  expect(bed.water).toBeGreaterThan(0);
  for (let i = 0; i < 320; i++) tick(s);
  tick(s, a);
  expect(p.basket).toBe(3);
  expect(p.score).toBe(0);
  p.slot = 3;
  s.left = 1;
  tick(s, a);
  expect(p.basket).toBe(0);
  expect(result(s)?.[0]?.score).toBe(3);
  expect(soloOutcome(s)?.won).toBe(false);
  p.score = s.target;
  expect(soloOutcome(s)?.won).toBe(true);
});
it("requires pest removal, uses rare seeds once, rain waters and heat dries", () => {
  const s = create(setup(1));
  const p = s.players[0]!,
    bed = p.beds[0]!;
  p.seeds = 1;
  tick(s, a);
  expect(bed.crop).toBe(2);
  expect(p.seeds).toBe(0);
  bed.bug = true;
  s.weather = 1;
  tick(s);
  expect(bed.growth).toBe(0);
  tick(s, a);
  expect(bed.bug).toBe(false);
  tick(s);
  expect(bed.growth).toBeGreaterThan(0);
  s.weather = 2;
  bed.water = 3;
  tick(s);
  expect(bed.water).toBe(1);
  bed.growth = 300;
  tick(s, a);
  expect(p.basket).toBe(8);
});
it.each([0, 1])("lets a gardener harvest before theft from seat %i", (i) => {
  const s = create(setup(2));
  const owner = s.players[i]!,
    other = s.players[1 - i]!,
    bed = owner.beds[0]!;
  bed.crop = 1;
  bed.growth = 300;
  tick(s, ...(i ? [b, a] : [a, b]));
  expect(owner.basket).toBe(3);
  expect(other.basket).toBe(0);
});
it("helps the next player and cannot steal again until recharged", () => {
  const s = create(setup(2));
  const p = s.players[0]!,
    bed = s.players[1]!.beds[0]!;
  bed.crop = 1;
  bed.bug = true;
  tick(s, b);
  expect(bed.bug).toBe(false);
  expect(p.seeds).toBe(1);
  bed.growth = 300;
  tick(s, b);
  expect(bed.crop).toBe(1);
  p.cool = 0;
  tick(s, b);
  expect(bed.crop).toBe(0);
  expect(p.basket).toBe(3);
});
it("moves over the four stops, sells a full basket and breaks ties by first sale", () => {
  const s = create(setup(2));
  const p = s.players[0]!,
    r = s.players[1]!;
  tick(s, input({ x: -1 }));
  expect(p.slot).toBe(3);
  p.basket = 10;
  tick(s, a);
  expect(p.score).toBe(12);
  r.score = 12;
  r.last = p.last - 10;
  s.left = 0;
  expect(result(s)?.[0]?.seat).toBe(0);
});
it("gives better bots an advantage", () => {
  const run = (skill: "easy" | "hard") => playMatch(game, { setup: setup(1), skill }).result![0]!.score;
  expect(run("hard")).toBeGreaterThan(run("easy"));
});
it("shows the current action and only grants one spare seed in solo play", () => {
  const s = create(setup(1));
  const p = s.players[0]!;
  expect(game.controls(s, 0, "cs")).toMatchObject({ a: "Zasadit", b: "Semínko" });
  tick(s, b);
  expect(game.controls(s, 0, "cs")).toMatchObject({ a: "Zasít", bOff: true });
  for (let i = 0; i < 600; i++) tick(s, b);
  expect(p.seeds).toBe(1);
  expect(soloOutcome(s)).toBeNull();
  s.left = 0;
  for (const stars of [1, 2, 3]) {
    p.score = (s.target * (stars + 1)) / 2;
    expect(soloOutcome(s)?.stars).toBe(stars);
  }
});
it("sends pests to the same bed for everyone, even when nobody presses a button", () => {
  const s = create(setup(2));
  for (const p of s.players) for (const bed of p.beds) bed.crop = 1;
  for (let i = 0; i < 510; i++) tick(s);
  const bugs = s.players.map((p) => p.beds.findIndex((b) => b.bug));
  expect(bugs[0]).toBeGreaterThanOrEqual(0);
  expect(bugs[1]).toBe(bugs[0]);
});

it("sends a pest from the stall and allows the owner to clear it", () => {
  const s = create(setup(2));
  s.players[0]!.slot = 3;
  const bed = s.players[1]!.beds[0]!;
  bed.crop = 1;
  bed.water = 300;
  tick(s, b);
  expect(bed.bug).toBe(true);
  expect(bed.growth).toBe(0);
  tick(s, b, a);
  expect(bed.bug).toBe(false);
  expect(bed.growth).toBe(1);
});
