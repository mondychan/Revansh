import { input } from "@gamerr/kit";
import { playMatch, setup } from "@gamerr/kit/testing";
import { expect, it } from "vitest";
import game from "./index.ts";
import { cell, create, RULES, step } from "./sim.ts";

const quiet = () => {};
it("quakes remove the refuge before the next flood", () => {
  const s = create(setup(1));
  const p = s.players[0]!;
  const i = cell(p);
  s.high[i] = true;
  s.hazards = [{ kind: "quake", cells: [i] }];
  s.tick = RULES.period - 1;
  step(s, [input({ pressedA: true })], quiet);
  expect(s.high[i]).toBe(false);
  expect(p.saved).toBe(1);
  s.hazards = [{ kind: "flood", cells: [] }];
  s.tick = RULES.period - 1;
  p.jump = 0;
  step(s, [], quiet);
  expect(p.saved).toBe(1);
});
it("holding on protects against wind, but not a rock falling on that same tile", () => {
  for (const impact of [false, true]) {
    const s = create(setup(2));
    const i = cell(s.players[0]!);
    s.hazards = [{ kind: "wind", cells: [i] }];
    if (impact) s.hazards.push({ kind: "meteor", cells: [i] });
    s.tick = RULES.period - 1;
    step(s, [input({ b: true })], quiet);
    expect(s.players[0]!.saved).toBe(impact ? 0 : 1);
  }
});
it("simultaneous hits break every streak once with no permanent elimination", () => {
  const s = create(setup(2));
  s.hazards = [{ kind: "lava", cells: s.players.map(cell) }];
  for (const p of s.players) p.streak = 4;
  s.tick = RULES.period - 1;
  step(s, [], quiet);
  expect(s.players.map((p) => p.streak)).toEqual([0, 0]);
  s.hazards = [];
  s.tick = RULES.period - 1;
  step(s, [], quiet);
  expect(s.players.map((p) => p.saved)).toEqual([1, 1]);
});
it("hard bots read combinations better than easy ones", () => {
  const score = (skill: "hard" | "easy") =>
    Array.from({ length: 10 }, (_, i) => playMatch(game, { setup: setup(1, i + 5), skill }).result![0]!.score).reduce(
      (a, b) => a + b,
    );
  expect(score("hard")).toBeGreaterThan(score("easy"));
});
