import type { FromServer } from "@gamerr/kit";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Displays } from "./displays.ts";
import { Rooms } from "./rooms.ts";
import { createSimulation } from "./simulation.ts";

function peer() {
  const messages: FromServer[] = [];
  return { address: "local", send: (m: FromServer) => messages.push(m), messages, close: vi.fn() };
}
beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());
it("pairs separately from phones, bounds displays and releases the room after a grace period", async () => {
  const rooms = new Rooms();
  const displays = new Displays(rooms, 1, createSimulation);
  const first = peer();
  await displays.join(first, { t: "screen" });
  const frame = first.messages[0];
  if (frame?.t !== "display") throw new Error("Missing snapshot");
  const { info } = frame.data as { info: { pin: string; code: string } };
  expect(info.pin).toMatch(/^\d{8}$/);
  const wrong = peer();
  await displays.join(wrong, { t: "screen", pin: info.code });
  expect(wrong.messages).toEqual([{ t: "error", error: "no-room" }]);
  const phone = peer();
  rooms.receive(phone, { t: "join", code: info.code, name: "Player" });
  expect(phone.messages).toContainEqual({ t: "tv", on: true, simulated: true });
  expect(JSON.stringify(phone.messages)).not.toContain(info.pin);
  const others = Array.from({ length: 7 }, () => peer());
  for (const other of others) await displays.join(other, { t: "screen", pin: info.pin });
  const full = peer();
  await displays.join(full, { t: "screen", pin: info.pin });
  expect(full.messages).toEqual([{ t: "error", error: "full" }]);
  displays.leave(first);
  vi.advanceTimersByTime(600);
  for (const other of others) {
    expect(other.messages[0]).toMatchObject({ t: "display", data: { info: { code: info.code } } });
    displays.leave(other);
  }
  vi.advanceTimersByTime(30000);
  expect(rooms.size).toBe(1);
  vi.advanceTimersByTime(31000);
  expect(rooms.size).toBe(0);
  expect(phone.close).toHaveBeenCalledOnce();
  expect(vi.getTimerCount()).toBe(0);
});
it("can disable simulation without disabling classic rooms", async () => {
  const rooms = new Rooms();
  const displays = new Displays(rooms, 0, createSimulation);
  const tv = peer();
  await displays.join(tv, { t: "screen" });
  expect(tv.messages).toEqual([{ t: "error", error: "full" }]);
  rooms.receive(tv, { t: "host" });
  expect(rooms.size).toBe(1);
});
it("at capacity immediately reuses an empty room, protecting phones and fresh lobbies", async () => {
  const rooms = new Rooms();
  const displays = new Displays(rooms, 2, createSimulation);
  const active = peer(),
    empty = peer(),
    waiting = peer();
  await displays.join(active, { t: "screen" });
  await displays.join(empty, { t: "screen" });
  const snapshot = active.messages[0];
  if (snapshot?.t !== "display") throw new Error("Missing snapshot");
  const { info } = snapshot.data as { info: { code: string } };
  const phone = peer();
  rooms.receive(phone, { t: "join", code: info.code, name: "Ana" });
  displays.leave(active);
  await displays.join(waiting, { t: "screen" });
  expect(waiting.messages.at(-1)).toEqual({ t: "error", error: "full" });
  displays.leave(empty);
  await displays.join(waiting, { t: "screen" });
  expect(waiting.messages.at(-1)?.t).toBe("display");
  expect(phone.close).not.toHaveBeenCalled();
  expect(rooms.size).toBe(2);
});
it("evicts the oldest idle TV under pressure and expires remaining idle rooms", async () => {
  const rooms = new Rooms();
  const displays = new Displays(rooms, 2, createSimulation);
  const first = peer(),
    second = peer(),
    third = peer();
  await displays.join(first, { t: "screen" });
  vi.advanceTimersByTime(60000);
  await displays.join(second, { t: "screen" });
  vi.advanceTimersByTime(61000);
  await displays.join(third, { t: "screen" });
  expect(first.close).toHaveBeenCalledOnce();
  expect(first.messages.at(-1)).toEqual({ t: "error", error: "no-room" });
  expect(second.close).not.toHaveBeenCalled();
  expect(third.messages[0]?.t).toBe("display");
  expect(rooms.size).toBe(2);
  vi.advanceTimersByTime(601000);
  expect(rooms.size).toBe(0);
  expect(vi.getTimerCount()).toBe(0);
});
it("keeps a TV with a connected phone even after the idle timeout", async () => {
  const rooms = new Rooms();
  const displays = new Displays(rooms, 1, createSimulation);
  const tv = peer();
  await displays.join(tv, { t: "screen" });
  const frame = tv.messages[0];
  if (frame?.t !== "display") throw new Error("Missing snapshot");
  const { info } = frame.data as { info: { code: string } };
  const phone = peer();
  rooms.receive(phone, { t: "join", code: info.code, name: "Tom" });
  vi.advanceTimersByTime(601000);
  const other = peer();
  await displays.join(other, { t: "screen" });
  expect(other.messages[0]).toEqual({ t: "error", error: "full" });
  expect(tv.close).not.toHaveBeenCalled();
  rooms.leave(phone);
  vi.advanceTimersByTime(121000);
  await displays.join(other, { t: "screen" });
  expect(other.messages.at(-1)?.t).toBe("display");
});
it.each(["leave", "timeout", "rejoin", "pressure"])("cleans up after the last phone with %s", async (mode) => {
  const rooms = new Rooms();
  const displays = new Displays(rooms, 1, createSimulation);
  const tv = peer();
  await displays.join(tv, { t: "screen" });
  const frame = tv.messages[0];
  if (frame?.t !== "display") throw new Error("Missing snapshot");
  const { info } = frame.data as { info: { code: string } };
  const one = peer(),
    two = peer();
  const join = { t: "join" as const, code: info.code, name: "Test" };
  rooms.receive(one, join);
  rooms.receive(two, join);
  rooms.receive(one, { t: "leave" });
  expect(rooms.size).toBe(1);
  if (mode === "leave") rooms.receive(two, { t: "leave" });
  else {
    rooms.leave(two);
    vi.advanceTimersByTime(29000);
    expect(rooms.size).toBe(1);
    if (mode === "rejoin") {
      const joined = two.messages[0];
      if (joined?.t !== "joined") throw new Error("Missing token");
      const back = peer();
      rooms.receive(back, { ...join, token: joined.token });
      vi.advanceTimersByTime(31000);
      expect(tv.close).not.toHaveBeenCalled();
      rooms.receive(back, { t: "leave" });
    } else if (mode === "pressure") {
      const next = peer();
      await displays.join(next, { t: "screen" });
      expect(next.messages[0]?.t).toBe("display");
      expect(tv.close).toHaveBeenCalledOnce();
      expect(rooms.size).toBe(1);
      return;
    } else vi.advanceTimersByTime(1500);
  }
  expect(tv.close).toHaveBeenCalledOnce();
  expect(rooms.size).toBe(0);
  expect(vi.getTimerCount()).toBe(0);
});
