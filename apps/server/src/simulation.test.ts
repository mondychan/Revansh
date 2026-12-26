import { Match, NO_INPUT } from "@gamerr/kit";
import { setup } from "@gamerr/kit/testing";
import { expect, it } from "vitest";
import { applyDelta, difference } from "../../web/src/tv/display.ts";
import { GAMES } from "../../web/src/tv/games.ts";
import { createSimulation } from "./simulation.ts";

it.each(GAMES)("replicates $id through JSON, including late joins", (game) => {
  const match = new Match(game, setup(game.players.max, 15, "quick"));
  let base = structuredClone(match.state);
  let copy = JSON.parse(JSON.stringify(match.state));
  for (let step = 0; step < 600 && !match.result; step++) {
    match.step(
      () => NO_INPUT,
      () => {},
    );
    const patch = difference(base, match.state);
    if (patch !== undefined) {
      base = applyDelta(base, patch, true);
      copy = applyDelta(copy, JSON.parse(JSON.stringify(patch)));
    }
    if (step % 60 === 0) expect(JSON.parse(JSON.stringify(copy))).toEqual(JSON.parse(JSON.stringify(match.state)));
    if (step === 300) copy = JSON.parse(JSON.stringify(match.state));
  }
  expect(JSON.parse(JSON.stringify(copy))).toEqual(JSON.parse(JSON.stringify(match.state)));
});
it("keeps room preferences isolated and sends no idle frames", () => {
  const a = createSimulation("12345678", () => {});
  const b = createSimulation("87654321", () => {});
  for (const sim of [a, b]) {
    sim.receive({ t: "room", code: "BCDF", token: "private" });
    sim.receive({ t: "seat", seat: 0, state: "on", name: "Tom" });
    sim.tick(0.1, true, true);
  }
  a.receive({ t: "from", seat: 0, d: { k: "m", m: { do: "tv-lang", lang: "cs" } } });
  expect(a.tick(0.1, true, false)?.info?.lang).toBe("cs");
  expect(b.tick(0.1, true, true)?.info?.lang).toBe("en");
  expect(a.tick(0.1, true, false)).toBeNull();
  expect(JSON.stringify(a.tick(0.1, true, true))).not.toContain("private");
});
it.each([
  { screens: [10, 20], players: [10, 20, 10, 20], expected: [0, 1, 0, 1] },
  { screens: [10, 20, 30], players: [10, 20, 30, 30], expected: null },
  { screens: [10, 20], players: [10, 10, 10, 20], expected: null },
  { screens: [10], players: [10, 10, 10, 10], expected: null },
])("automatically deals playable teams for $screens and $players", ({ screens, players, expected }) => {
  const sim = createSimulation("12345678", () => {});
  sim.receive({ t: "room", code: "BCDF", token: "test" });
  sim.screens(screens);
  for (const [seat, screen] of players.entries())
    sim.receive({ t: "seat", seat, name: String(seat), state: "on" }, screen);
  sim.tick(0.1, true, true);
  for (const game of GAMES.filter((g) => g.teams)) {
    for (const m of [{ do: "lobby" }, { do: "pick", game: game.id }, { do: "start" }]) {
      sim.receive({ t: "from", seat: 0, d: { k: "m", m } });
    }
    const frame = sim.tick(0.1, true, false);
    const teams = frame?.setup?.seats.map((s) => s.team);
    expect(teams?.filter((t) => t === 0).length).toBeGreaterThanOrEqual(2);
    expect(teams?.filter((t) => t === 1).length).toBeGreaterThanOrEqual(2);
    if (expected) expect(teams?.slice(0, 4)).toEqual(expected);
  }
});
