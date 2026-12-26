import type { ToServer } from "../../../packages/kit/src/index.ts";

const DAY = 86400000;
const MINUTE = 60000;
type Stats = Extract<ToServer, { t: "frames" }>;
type Path = "WebRTC" | "WebSocket" | "TV";
interface Bucket {
  minute: number;
  session: number;
  multi: boolean;
  game: string;
  phase: string;
  device: number;
  path: Path;
  count: number;
  sum: number;
  peak: number;
  changes: number;
  jitter: number;
  warnings: number;
  drops: number;
  missing: number;
  frames: number;
  duration: number;
  busy: number;
  worst: number;
}
const finite = (v: unknown, max: number): v is number =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= max;
const round = (n: number) => Math.round(n * 10) / 10;

// Keep only numerical summaries. No room codes, addresses, names or controller payloads.
export class Diagnostics {
  private serial = 0;
  private readonly rows = new Map<string, Bucket>();
  readonly games: Set<string>;
  readonly now: () => number;
  private readonly limit: number;
  constructor(games: string[], now = Date.now, limit = 16384) {
    this.games = new Set(games);
    this.now = now;
    this.limit = limit;
  }
  room(multi: boolean) {
    return new RoomStats(this, ++this.serial, multi);
  }
  prune() {
    const cutoff = this.now() - DAY;
    for (const [key, row] of this.rows) {
      if (row.minute > cutoff) break;
      this.rows.delete(key);
    }
  }
  bucket(session: number, multi: boolean, game: string, phase: string, device: number, path: Path) {
    const minute = Math.floor(this.now() / MINUTE) * MINUTE;
    const key = [minute, session, game, phase, device, path].join("/");
    let row = this.rows.get(key);
    if (!row) {
      if (this.rows.size >= this.limit) this.rows.delete(this.rows.keys().next().value as string);
      row = {
        minute,
        session,
        multi,
        game,
        phase,
        device,
        path,
        count: 0,
        sum: 0,
        peak: 0,
        changes: 0,
        jitter: 0,
        warnings: 0,
        drops: 0,
        missing: 0,
        frames: 0,
        duration: 0,
        busy: 0,
        worst: 0,
      };
      this.rows.set(key, row);
    }
    return row;
  }
  report() {
    this.prune();
    return Array.from(this.rows.values(), (r) => ({
      utc: new Date(r.minute).toISOString(),
      session: r.session,
      multi: r.multi,
      game: r.game,
      phase: r.phase,
      device: r.device,
      path: r.path,
      drops: r.drops,
      ...(r.path === "TV"
        ? {
            fps: r.duration ? round((1000 * r.frames) / r.duration) : null,
            frameWorkPct: r.duration ? round((100 * r.busy) / r.duration) : null,
            longestFrameMs: r.worst,
          }
        : {
            samples: r.count,
            meanMs: r.count ? round(r.sum / r.count) : null,
            maxMs: r.count ? r.peak : null,
            jitterMs: r.changes ? round(r.jitter / r.changes) : null,
            over120: r.warnings,
            missing: r.missing,
          }),
    }));
  }
}
export class RoomStats {
  private readonly log: Diagnostics;
  private readonly id: number;
  private readonly multi: boolean;
  private phase = "lobby";
  private game = "unknown";
  private readonly last = new Map<number, { at: number; path: Path; ms?: number }>();
  private readonly displays = new WeakMap<object, { id: number; at: number }>();
  private next = 0;
  constructor(log: Diagnostics, id: number, multi: boolean) {
    this.log = log;
    this.id = id;
    this.multi = multi;
  }
  screen(d: unknown) {
    if (!d || typeof d !== "object" || !("k" in d) || d.k !== "s" || !("s" in d)) return;
    const s = d.s;
    if (!s || typeof s !== "object" || !("on" in s) || !("host" in s) || s.host !== true) return;
    if (s.on !== "lobby" && s.on !== "how" && s.on !== "game" && s.on !== "results") return;
    if (s.on !== this.phase) this.last.clear();
    this.phase = s.on;
    const game = s.on === "lobby" && "picked" in s ? s.picked : s.on === "results" && "game" in s ? s.game : null;
    if (typeof game === "string" && this.log.games.has(game)) this.game = game;
  }
  private row(device: number, path: Path) {
    return this.log.bucket(this.id, this.multi, this.phase === "lobby" ? "lobby" : this.game, this.phase, device, path);
  }
  ping(seat: number, d: unknown) {
    if (!d || typeof d !== "object" || !("k" in d) || d.k !== "p") return;
    const at = this.log.now();
    const prev = this.last.get(seat);
    if (prev && at - prev.at < 1000) return;
    const path = "direct" in d && d.direct === true && !this.multi ? "WebRTC" : "WebSocket";
    const ms = "sample" in d ? d.sample : undefined;
    const row = this.row(seat + 1, path);
    if ("delay" in d && finite(d.delay, 9999) && d.delay > 120) row.warnings++;
    if (ms === null) row.missing++;
    if (finite(ms, 60000)) {
      row.count++;
      row.sum += ms;
      row.peak = Math.max(row.peak, ms);
      if (prev?.path === path && prev.ms !== undefined && at - prev.at < 5000) {
        row.changes++;
        row.jitter += Math.abs(ms - prev.ms);
      }
    }
    this.last.set(seat, { at, path, ms: finite(ms, 60000) ? ms : undefined });
  }
  drop(seat: number) {
    this.row(seat + 1, this.last.get(seat)?.path ?? "WebSocket").drops++;
    this.last.delete(seat);
  }
  tv(peer: object, stats?: Stats) {
    let display = this.displays.get(peer);
    if (!display) {
      display = { id: ++this.next, at: -Infinity };
      this.displays.set(peer, display);
    }
    if (!stats) {
      this.row(display.id, "TV").drops++;
      return;
    }
    const now = this.log.now();
    if (now - display.at < 3000) return;
    const { frames, duration, busy, worst } = stats;
    if (
      !finite(frames, 3000) ||
      !finite(duration, 15000) ||
      duration < 4000 ||
      !finite(busy, duration) ||
      !finite(worst, duration)
    )
      return;
    display.at = now;
    const row = this.row(display.id, "TV");
    row.frames += frames;
    row.duration += duration;
    row.busy += busy;
    row.worst = Math.max(row.worst, worst);
  }
}
