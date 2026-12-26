import { randomInt } from "node:crypto";
import type { ToServer } from "../../../packages/kit/src/index.ts";
import type { Peer, Rooms } from "./rooms.ts";
import type { createSimulation } from "./simulation.ts";

type Factory = typeof createSimulation;
type ScreenRequest = Extract<ToServer, { t: "screen" }>;
interface Group {
  pin: string;
  host: Peer;
  screens: Map<Peer, number>;
  simulation: ReturnType<Factory>;
  fresh: boolean;
  last: number;
  absent: number;
  emptySince: number | null;
  hadPhones: boolean;
  timer?: ReturnType<typeof setTimeout>;
}
const bundle = "../dist/simulation.mjs";
const MAX_SCREENS = 8;
const GRACE = 60_000;
const RECONNECT = 30_000;
const EMPTY_TTL = 10 * 60_000;
const EVICT_AFTER = 2 * 60_000;

// Ordinary rooms retain the original relay. Only a multi-screen room has an internal TV.
export class Displays {
  private readonly groups = new Map<string, Group>();
  private readonly viewers = new Map<Peer, Group>();
  private readonly pending = new Set<Peer>();
  private readonly attempts = new Map<string, { count: number; until: number }>();
  private readonly rooms: Rooms;
  private readonly limit: number;
  private factory?: Factory;
  constructor(rooms: Rooms, limit = 16, factory?: Factory) {
    this.rooms = rooms;
    this.limit = Number.isSafeInteger(limit) && limit >= 0 ? limit : 16;
    this.factory = factory;
  }
  has(peer: Peer) {
    return this.viewers.has(peer) || this.pending.has(peer);
  }
  frames(peer: Peer, message: Extract<ToServer, { t: "frames" }>) {
    const group = this.viewers.get(peer);
    if (group) this.rooms.stats(group.host)?.tv(peer, message);
  }
  leave(peer: Peer) {
    this.pending.delete(peer);
    const group = this.viewers.get(peer);
    if (!group) return;
    this.viewers.delete(peer);
    this.rooms.stats(group.host)?.tv(peer);
    group.screens.delete(peer);
    group.simulation.screens([...group.screens.values()]);
    if (!group.screens.size) group.absent = performance.now();
  }
  // Prefer an abandoned room. A TV waiting for its players gets a guaranteed
  // pairing window. Never reclaim a slot while a controller is connected.
  private reclaim() {
    const now = performance.now();
    let candidate: Group | undefined;
    for (const group of this.groups.values()) {
      if (this.rooms.hasPhones(group.host) || group.emptySince === null) continue;
      if (!group.hadPhones && group.screens.size && now - group.emptySince < EVICT_AFTER) continue;
      if (
        !candidate ||
        (group.screens.size === 0 && candidate.screens.size > 0) ||
        (Boolean(group.screens.size) === Boolean(candidate.screens.size) &&
          group.emptySince < (candidate.emptySince ?? Infinity))
      )
        candidate = group;
    }
    if (candidate) this.stop(candidate, undefined, true);
  }
  async join(peer: Peer, request: ScreenRequest) {
    if (this.has(peer) || this.rooms.has(peer)) return;
    const now = Date.now();
    for (const [address, attempt] of this.attempts) if (attempt.until <= now) this.attempts.delete(address);
    const budget = this.attempts.get(peer.address) ?? { count: 0, until: now + 60_000 };
    this.attempts.set(peer.address, budget);
    if (++budget.count > 20) return peer.send({ t: "error", error: "slow-down" });
    if (request.pin !== undefined) {
      const group = typeof request.pin === "string" && this.groups.get(request.pin);
      if (!group) return peer.send({ t: "error", error: "no-room" });
      if (group.screens.size >= MAX_SCREENS) return peer.send({ t: "error", error: "full" });
      return this.attach(group, peer, request.screen);
    }
    if (this.groups.size + this.pending.size >= this.limit) this.reclaim();
    if (this.groups.size + this.pending.size >= this.limit) return peer.send({ t: "error", error: "full" });
    this.pending.add(peer);
    try {
      this.factory ??= (await import(bundle)).createSimulation as Factory;
      if (!this.pending.delete(peer)) return;
      let pin: string;
      do {
        pin = String(randomInt(10000000, 100000000));
      } while (this.groups.has(pin));

      let group: Group | undefined;
      const host: Peer = {
        simulated: true,
        address: peer.address,
        close: () => {},
        send: (message) => {
          if (message.t === "error") return peer.send(message);
          if (!group) return;
          if (message.t === "seat") {
            if (this.rooms.hasPhones(host)) {
              group.hadPhones = true;
              group.emptySince = null;
            } else if (group.hadPhones) {
              if (message.state === "gone") return this.stop(group, undefined, true);
              group.emptySince ??= performance.now();
              group.fresh = true;
            }
          }
          try {
            group.simulation.receive(message, message.t === "seat" ? this.rooms.screen(host, message.seat) : undefined);
          } catch (error) {
            this.stop(group, error);
          }
        },
      };
      const simulation = this.factory(pin, (m) => this.rooms.receive(host, m));
      group = {
        pin,
        host,
        screens: new Map(),
        simulation,
        last: performance.now(),
        absent: 0,
        emptySince: performance.now(),
        hadPhones: false,
        fresh: true,
      };
      this.rooms.receive(host, { t: "host" });
      if (!this.rooms.has(host)) return;
      this.groups.set(pin, group);
      this.attach(group, peer);
      this.run(group);
    } catch (error) {
      this.pending.delete(peer);
      console.error("Could not start multi-screen room", error);
      peer.send({ t: "error", error: "slow-down" });
    }
  }
  private attach(group: Group, peer: Peer, previous?: number) {
    if (!group.screens.size) group.last = performance.now();
    if (!group.hadPhones) group.emptySince = performance.now();
    const used = new Set(group.screens.values());
    let id = previous;
    while (
      !id ||
      !Number.isSafeInteger(id) ||
      id < 10000000 ||
      id >= 100000000 ||
      String(id) === group.pin ||
      used.has(id)
    )
      id = randomInt(10000000, 100000000);
    group.screens.set(peer, id);
    group.simulation.screens([...group.screens.values()]);
    group.fresh = true;
    this.viewers.set(peer, group);
  }
  private stop(group: Group, error?: unknown, idle = false) {
    if (error) console.error("Multi-screen room stopped", error);
    clearTimeout(group.timer);
    this.groups.delete(group.pin);
    this.rooms.drop(group.host);
    for (const peer of group.screens.keys()) {
      this.viewers.delete(peer);
      if (idle) peer.send({ t: "error", error: "no-room" });
      peer.close();
    }
  }
  private run(group: Group) {
    const now = performance.now();
    const visible = group.screens.size > 0;
    if (
      group.emptySince !== null &&
      now - group.emptySince >= (group.hadPhones ? RECONNECT : EMPTY_TTL) &&
      !this.rooms.hasPhones(group.host)
    )
      return this.stop(group, undefined, true);
    if (!visible && now - group.absent > GRACE) return this.stop(group);
    if (!visible || (group.hadPhones && group.emptySince !== null && !group.fresh)) {
      group.last = now;
      group.timer = setTimeout(() => this.run(group), 250);
      group.timer.unref();
      return;
    }
    try {
      const frame = group.simulation.tick(Math.min((now - group.last) / 1000, 0.08), visible, group.fresh);
      group.last = now;
      if (frame) {
        const message = { t: "display" as const, data: frame };
        if (group.fresh) {
          for (const [peer, screen] of group.screens) peer.send({ ...message, screen });
          group.fresh = false;
        } else {
          const raw = JSON.stringify(message);
          for (const peer of group.screens.keys()) peer.send(message, raw);
        }
      }
    } catch (error) {
      return this.stop(group, error);
    }
    // Wake at the next simulation boundary, including the fractional time
    // left over after the last step. Avoid regularly skipping a frame.
    const delay = group.simulation.playing ? group.simulation.untilStep : this.rooms.hasPhones(group.host) ? 40 : 250;
    group.timer = setTimeout(() => this.run(group), Math.max(1, Math.ceil(delay - (performance.now() - now))));
    group.timer.unref();
  }
}
