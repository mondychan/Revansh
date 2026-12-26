import { expect, it } from "vitest";
import { Diagnostics } from "./diagnostics.ts";
import { Rooms } from "./rooms.ts";

it("aggregates per route, game and seat without retaining personal fields", () => {
  let now = 0;
  const log = new Diagnostics(["bowling"], () => now);
  const stats = log.room(false);
  stats.screen({ k: "s", s: { on: "lobby", host: true, picked: "bowling", hostName: "Secret" } });
  stats.screen({ k: "s", s: { on: "game", host: true, layout: { word: "private" } } });
  for (const sample of [30, 180, 60]) {
    stats.ping(0, { k: "p", sample, direct: true, delay: sample });
    now += 2000;
  }
  stats.ping(0, { k: "p", sample: null, direct: false, delay: 90 });
  stats.drop(0);
  stats.tv({}, { t: "frames", duration: 5000, busy: 1250, worst: 95, frames: 300 });
  expect(log.report()).toMatchObject([
    { game: "bowling", device: 1, path: "WebRTC", samples: 3, meanMs: 90, maxMs: 180, jitterMs: 135, over120: 1 },
    { path: "WebSocket", missing: 1, drops: 1, jitterMs: null },
    { path: "TV", fps: 60, frameWorkPct: 25, longestFrameMs: 95 },
  ]);
  expect(JSON.stringify(log.report())).not.toMatch(/Secret|private/);
  now += 86400000;
  expect(log.report()).toEqual([]);
});
it("bounds memory and ignores invalid frames and repeated pings", () => {
  let now = 0;
  const log = new Diagnostics([], () => now, 2);
  const stats = log.room(true);
  stats.tv({}, { t: "frames", duration: 5000, busy: Infinity, frames: 50, worst: 0 });
  stats.ping(0, { k: "p", direct: true, sample: 10 });
  stats.ping(0, { k: "p", direct: true, sample: 100 });
  expect(log.report()).toMatchObject([{ path: "WebSocket", samples: 1, maxMs: 10 }]);
  for (let i = 0; i < 3; i++) {
    now += 60000;
    stats.ping(0, { k: "p", sample: i });
  }
  expect(log.report()).toMatchObject([{ meanMs: 1 }, { meanMs: 2 }]);
});
it("accepts ping metadata with an unmodified classic TV", () => {
  const log = new Diagnostics([]);
  const rooms = new Rooms(Date.now, 10, log);
  let code = "";
  const tv = {
    address: "local",
    send: (m: { t: string; code?: string }) => {
      if (m.code) code = m.code;
    },
    close: () => {},
  };
  const phone = { ...tv };
  rooms.receive(tv, { t: "host" });
  rooms.receive(phone, { t: "join", code, name: "Test" });
  rooms.receive(phone, { t: "up", d: { k: "p", sample: 140, delay: 125, direct: false, t: 1 } });
  rooms.leave(phone);
  expect(log.report()).toMatchObject([{ meanMs: 140, drops: 1, over120: 1 }]);
});

const webos = {
  stage: "playing",
  preset: "balanced",
  humans: 2,
  bots: 3,
  width: 1280,
  height: 720,
  over100: 6,
  over250: 3,
  over500: 1,
} as const;
const frame = { t: "frames", duration: 5000, busy: 1200, worst: 700, frames: 180, webos } as const;

it("groups webOS windows by render settings, stage and players, summing stalls and keeping peak setup costs", () => {
  let now = 0;
  const log = new Diagnostics([], () => now);
  const stats = log.room(true);
  const display = {};
  const extra = { ...webos, name: "Secret", initMs: 135, disposeMs: 12 };
  stats.tv(display, { ...frame, webos: extra });
  stats.tv(display, frame);
  now += 5000;
  stats.tv(display, { ...frame, webos: { ...webos, initMs: 20, disposeMs: 23 } });
  now += 5000;
  stats.tv(display, { ...frame, webos: { ...webos, preset: "high", width: 1920 } });
  now += 5000;
  stats.tv(display, { ...frame, webos: { ...webos, stage: "results" } });
  now += 5000;
  stats.tv(display, { ...frame, webos: { ...webos, bots: 2 } });
  expect(log.report()).toMatchObject([
    { path: "TV", fps: 36, webos: { ...webos, over100: 12, over250: 6, over500: 2, initMs: 135, disposeMs: 23 } },
    { webos: { ...webos, preset: "high", width: 1920 } },
    { webos: { ...webos, stage: "results" } },
    { webos: { ...webos, bots: 2 } },
  ]);
  expect(JSON.stringify(log.report())).not.toContain("Secret");
});

it("keeps basic TV stats when an unknown or malformed extension is received", () => {
  const log = new Diagnostics([]);
  const stats = log.room(false);
  for (const invalid of [
    { gamePhase: "Secret" },
    { stage: "Secret" },
    { preset: "Secret" },
    { over100: 181 },
    { over250: 7 },
    { over500: -1 },
    { humans: 33 },
    { bots: 1.5 },
    { width: 0 },
    { height: Infinity },
    { initMs: -1 },
    { disposeMs: 60001 },
  ]) {
    stats.tv({}, { ...frame, webos: { ...webos, ...invalid } as typeof webos });
  }
  stats.ping(0, { k: "p", sample: 100 });
  for (const row of log.report()) {
    if (row.path === "TV") expect(row).toMatchObject({ fps: 36 });
    expect(row).not.toHaveProperty("webos");
    expect(row).not.toHaveProperty("p95Ms");
  }
});

it("computes nearest-rank RTT percentiles per phone path only after a webOS report in that session", () => {
  let now = 0;
  const log = new Diagnostics([], () => now);
  const stats = log.room(false);
  stats.ping(0, { k: "p", sample: 900, direct: true });
  stats.tv({}, frame);
  for (let i = 50; i > 0; i--) {
    now += 1000;
    stats.ping(0, { k: "p", sample: i, delay: 500, direct: true });
  }
  now += 1000;
  stats.ping(0, { k: "p", sample: null });
  now += 1000;
  stats.ping(0, { k: "p", sample: 7 });
  log.room(false).ping(0, { k: "p", sample: 123 });
  expect(log.report()).toMatchObject([
    { path: "WebRTC", samples: 51, percentileSamples: 50, p95Ms: 48, p99Ms: 50, maxMs: 900 },
    { path: "TV" },
    { path: "WebSocket", missing: 1, percentileSamples: 1, p95Ms: 7, p99Ms: 7 },
    { session: 2, samples: 1 },
  ]);
  expect(log.report()[3]).not.toHaveProperty("p99Ms");
  expect(JSON.stringify(log.report())).not.toContain('"rtt"');
});

it("bounds RTT storage even across repeated reconnections in one minute", () => {
  const log = new Diagnostics([], () => 0);
  const stats = log.room(true);
  stats.tv({}, frame);
  for (let i = 1; i <= 70; i++) {
    stats.ping(0, { k: "p", sample: i, direct: true });
    stats.drop(0);
  }
  expect(log.report()[1]).toMatchObject({
    path: "WebSocket",
    samples: 70,
    percentileSamples: 60,
    p95Ms: 57,
    p99Ms: 60,
  });
});
