import { type Input, input } from "@gamerr/kit";
import { playMatch, setup } from "@gamerr/kit/testing";
import { expect, it } from "vitest";
import game from "./index.ts";
import { create, outcome, result, type State, step } from "./sim.ts";

const a = input({ pressedA: true }),
  b = input({ pressedB: true });
function tick(s: State, ...controls: Input[]) {
  step(s, controls, () => {});
}
it.each([0, 1])("passes sorted parts from station %i and completes the second stage", (i) => {
  const s = create(setup(2));
  const p = s.line[i]!,
    q = s.line[1 - i]!;
  p.part.up = false;
  p.up = true;
  q.up = q.part.up;
  s.left = 1;
  tick(s, ...(i ? [input({}), a] : [a]));
  expect(q.part.packed).toBe(true);
  expect(q.part.up).toBe(false);
  expect(s.sent).toBe(0);
  s.left = 1;
  q.up = false;
  p.up = p.part.up;
  tick(s);
  expect(s.sent).toBe(2);
});
it("loses shared fuses on simultaneous mistakes, even on the last beat", () => {
  const s = create(setup(2));
  s.left = 1;
  s.fuses = 2;
  s.beats = 1;
  s.sent = s.target;
  for (const p of s.line) p.up = !p.part.up;
  tick(s);
  expect(s.fuses).toBe(0);
  expect(outcome(s)?.won).toBe(false);
  expect(result(s)).toHaveLength(2);
});
it("repairs once and accepts a delivery on the last beat", () => {
  const s = create(setup(1));
  const p = s.line[0]!;
  p.broken = true;
  p.up = p.part.up;
  p.part.packed = true;
  tick(s, b);
  tick(s, b);
  expect(p.repairs).toBe(1);
  s.sent = s.target - 1;
  s.left = 1;
  s.beats = 1;
  tick(s);
  expect(outcome(s)?.won).toBe(true);
  expect(result(s)?.[0]?.score).toBeGreaterThan(0);
});
it("a jam stops the parcel, and a shortfall loses the shift", () => {
  const s = create(setup(1));
  const p = s.line[0]!;
  p.broken = true;
  p.up = p.part.up;
  s.left = 1;
  s.beats = 1;
  const before = s.fuses;
  tick(s);
  expect(s.fuses).toBe(before - 1);
  expect(outcome(s)?.won).toBe(false);
});
it("hard crews beat easy crews", () => {
  const wins = (skill: "hard" | "easy") =>
    Array.from({ length: 10 }, (_, i) => playMatch(game, { setup: setup(4, i + 1), skill }).outcome?.won).filter(
      Boolean,
    ).length;
  expect(wins("hard")).toBeGreaterThan(wins("easy"));
});
it("locks a jammed gate, then sends a solo part around the loop", () => {
  const s = create(setup(1));
  const p = s.line[0]!;
  p.broken = true;
  expect(game.controls(s, 0, "cs")).toMatchObject({ aOff: true, bOff: false, b: "Opravit" });
  tick(s, a);
  expect(p.up).toBe(true);
  tick(s, b);
  expect(game.controls(s, 0, "cs")).toMatchObject({ aOff: false, bOff: true });
  p.part.up = p.up;
  s.left = 1;
  tick(s);
  expect(p.part.packed).toBe(true);
  expect(s.period).toBeLessThan(180);
  expect(outcome(s)).toBeNull();
});
it("shares stars according to the number of unspent fuses", () => {
  const s = create(setup(1));
  s.beats = 0;
  s.sent = s.target;
  s.max = 4;
  for (const stars of [1, 2, 3]) {
    s.fuses = stars;
    expect(outcome(s)?.stars).toBe(stars);
  }
});
