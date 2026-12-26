import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Person, Session } from "../web/src/tv/session.ts";
import { TVPerformance, type TVSettings } from "./performance.ts";

const make = (quality: TVSettings["quality"] = "auto") =>
  new TVPerformance({ quality, preset: "balanced", fixed: false });
beforeEach(() => {
  const data = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => data.get(key),
    setItem: (k: string, v: string) => data.set(k, v),
  });
  vi.stubGlobal("window", { innerWidth: 1920, innerHeight: 1080 });
});
afterEach(() => {
  vi.unstubAllGlobals();
});

it("keeps manual quality fixed even through slow frames and does not train Auto", () => {
  const tv = make("high");
  expect(tv.select("golf")).toBe("high");
  for (let i = 0; i < 10; i++) tv.adapt(15, 0.5);
  expect(tv.settings.preset).toBe("high");
  expect(make().select("golf")).toBe("medium");
});
it("learns WebGL detail per game without rebuilding the active view", () => {
  const tv = make();
  expect(tv.select("golf")).toBe("medium");
  tv.adapt(35, 0.85);
  tv.adapt(34, 0.85);
  expect(tv.settings.preset).toBe("balanced");
  expect(tv.select("golf")).toBe("low");
  expect(tv.select("other")).toBe("medium");
});
it("uses longer recovery than downgrade for drawings", () => {
  const tv = make();
  tv.select("doodle-relay");
  tv.adapt(20);
  tv.adapt(20);
  expect(tv.settings.preset).toBe("performance");
  for (let i = 0; i < 5; i++) tv.adapt(57);
  expect(tv.settings.preset).toBe("performance");
  tv.adapt(57);
  expect(tv.settings.preset).toBe("balanced");
});
it("separates repeated high raw RTT from isolated or delayed TV frames", () => {
  const tv = make();
  const player = {} as Person;
  tv.sample(player, 900, 1000);
  expect(tv.warn(player, 1100)).toBe(false);
  tv.sample(player, 160, 3000);
  expect(tv.warn(player, 3100)).toBe(true);
  tv.frame(700, 3200, "lobby");
  tv.sample(player, 800, 5100);
  tv.sample(player, 200, 7100);
  expect(tv.warn(player, 7200)).toBe(false);
  tv.sample(player, 220, 9100);
  expect(tv.warn(player, 9200)).toBe(true);
  expect(tv.warn(player, 15000)).toBe(false);
});
it("counts nested stalls across phase boundaries and only sends known phase names", () => {
  const tv = make();
  const session = {
    phase: "results",
    match: { setup: { seats: [{ bot: true }, { bot: false }] } },
  } as unknown as Session;
  tv.frame(105, 1000, "how");
  tv.frame(502, 2000, "playing", { phase: "intro" });
  tv.frame(260, 3000, "results");
  expect(tv.report(session, 40)).toMatchObject({
    over100: 3,
    over250: 2,
    over500: 1,
    stage: "playing",
    gamePhase: "intro",
    humans: 1,
    bots: 1,
  });
  tv.reset();
  tv.frame(17, 3100, "playing", { phase: "private label" });
  expect(tv.report(session, 60)).toMatchObject({ over100: 0, gamePhase: undefined });
});
