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
