import { Match } from "@gamerr/kit";
import { setup } from "@gamerr/kit/testing";
import { expect, it } from "vitest";
import template from "../games/_template/index.ts";

it("a failed solo challenge does not become a win or replace multiplayer rankings", () => {
  const soloOutcome = () => ({ id: "miss", won: false, stars: 0 as const });
  const game = { ...template, soloOutcome };
  const solo = new Match(game, setup(1));
  expect(solo.outcome).toBeNull();
  solo.result = [{ seat: 0, place: 1, score: 0 }];
  expect(solo.outcome).toEqual(soloOutcome());
  const two = new Match(game, setup(2));
  two.result = [...solo.result, { seat: 1, place: 2, score: 0 }];
  expect(two.outcome).toBeNull();
});
