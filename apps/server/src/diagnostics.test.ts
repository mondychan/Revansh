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
