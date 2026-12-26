import { type ToServer, TV_PHASES } from "@gamerr/kit";
import { drawStats, QUALITY, type Quality } from "@gamerr/kit/stage";
import type { Person, Session } from "../web/src/tv/session.ts";

type Report = NonNullable<Extract<ToServer, { t: "frames" }>["webos"]>;
type Preset = Report["preset"];
type Mode = "auto" | Preset;
export interface TVSettings {
  quality: Mode;
  preset: Preset;
  fixed: boolean;
  applyQuality?: () => void;
}
const levels = { high: "high", balanced: "medium", performance: "low" } as const;
const title = (s: string) => s[0]?.toUpperCase() + s.slice(1);

export class TVPerformance {
  readonly settings: TVSettings;
  private active: Mode = "auto";
  private game = "";
  private learned?: Preset;
  private slow = 0;
  private fast = 0;
  private stallUntil = 0;
  private loading = false;
  private samples = new Map<number, { count: number; at: number }>();
  private over100 = 0;
  private over250 = 0;
  private over500 = 0;
  private worst = 0;
  private gamePhase?: string;
  private stage: Report["stage"] = "connecting";
  private initMs?: number;
  private disposeMs?: number;
  private canvas?: HTMLCanvasElement;
  constructor(settings: TVSettings) {
    this.settings = settings;
  }

  get fixed() {
    return this.active !== "auto";
  }
  get reduced() {
    return this.settings.preset === "performance";
  }

  select(game = ""): Quality {
    this.loading = !!game;
    this.game = game;
    this.learned = undefined;
    this.active = this.settings.quality;
    this.settings.fixed = this.fixed;
    this.fast = this.slow = 0;
    this.canvas = undefined;
    let preset: Preset = "balanced";
    if (this.active !== "auto") preset = this.active;
    else if (game) {
      try {
        const saved = localStorage.getItem(`revansh.auto.${game}`);
        if (saved === "high" || saved === "performance") preset = saved;
      } catch {}
    }
    this.settings.preset = preset;
    return levels[preset];
  }

  begin() {
    this.loading = true;
  }
  ready(start: number, root: HTMLElement) {
    this.loading = false;
    this.initMs = Math.min(60000, Math.round(performance.now() - start));
    this.canvas = root.querySelector<HTMLCanvasElement>(":scope > canvas") ?? undefined;
  }
  disposed(start: number) {
    this.loading = false;
    this.disposeMs = Math.min(60000, Math.round(performance.now() - start));
    this.canvas = undefined;
  }

  // Raw RTT arrives one ping late. Do not infer a bad link from a blocked TV or the smoothed tail of a spike.
  sample(person: Person, raw: unknown, now = performance.now()) {
    const previous = this.samples.get(person.seat);
    const bad = typeof raw === "number" && raw > 120 && raw <= 60000 && !this.loading && now > this.stallUntil;
    const count = bad
      ? 1 + (previous && now - previous.at < 4500 && previous.at >= this.stallUntil ? previous.count : 0)
      : 0;
    this.samples.set(person.seat, { count, at: now });
  }
  warn(person: Person, now = performance.now()) {
    const last = this.samples.get(person.seat);
    return !!last && last.count >= 2 && now - last.at < 4500 && last.at >= this.stallUntil && !this.loading;
  }

  frame(ms: number, end: number, stage: Report["stage"], state?: unknown) {
    if (ms > this.worst) {
      this.worst = ms;
      this.stage = stage;
      const phase =
        stage === "playing" && state && typeof state === "object" && "phase" in state ? state.phase : undefined;
      this.gamePhase = typeof phase === "string" && TV_PHASES.includes(phase) ? phase : undefined;
    }
    if (ms > 100) {
      this.over100++;
      this.stallUntil = end + 3000;
    }
    if (ms > 250) this.over250++;
    if (ms > 500) this.over500++;
  }
  reset() {
    this.over100 = this.over250 = this.over500 = this.worst = 0;
    this.initMs = this.disposeMs = undefined;
  }
  private resolution() {
    const canvas = this.canvas;
    return canvas?.isConnected && canvas.width && canvas.height
      ? { width: canvas.width, height: canvas.height }
      : { width: window.innerWidth, height: window.innerHeight };
  }
  status(now: number) {
    const { width, height } = this.resolution();
    const mode = this.fixed ? "" : "Auto · ";
    const state = this.loading ? "Loading" : now < this.stallUntil ? "TV frame delayed" : "";
    return [`${mode + title(this.settings.preset)}   ${width}×${height}`, ...(state ? [state] : [])];
  }
  report(session: Session, fps: number): Report {
    const seats = session.match?.setup.seats;
    const bots = seats?.filter((p) => p.bot).length ?? 0;
    const report = {
      stage: this.stage,
      gamePhase: this.gamePhase,
      over100: this.over100,
      over250: this.over250,
      over500: this.over500,
      bots,
      humans: seats ? seats.length - bots : session.players.length,
      preset: this.settings.preset,
      ...this.resolution(),
      initMs: this.initMs,
      disposeMs: this.disposeMs,
    };
    if (
      session.phase === "playing" &&
      !session.paused &&
      !session.menuOpen &&
      !this.loading &&
      !this.fixed &&
      this.game
    ) {
      this.adapt(fps, drawStats()?.scale);
    }
    return report;
  }

  // Pace handles live WebGL resizing. Change expensive scene assets only on the next load.
  adapt(fps: number, scale?: number) {
    if (this.fixed || !this.game) return;
    this.slow = fps < 40 ? this.slow + 1 : 0;
    this.fast = fps >= 55 ? this.fast + 1 : 0;
    let next = this.settings.preset;
    if (this.slow >= 2 || (scale !== undefined && scale < levelsScale(next))) {
      next = next === "high" ? "balanced" : "performance";
    } else if (this.fast >= 6 && (scale === undefined || scale >= levelsScale(next))) {
      next = next === "performance" ? "balanced" : "high";
    } else return;
    this.fast = this.slow = 0;
    if (next === this.settings.preset || next === this.learned) return;
    this.learned = next;
    try {
      localStorage.setItem(`revansh.auto.${this.game}`, next);
    } catch {}
    if (scale === undefined && this.game === "doodle-relay") this.settings.preset = next;
  }
}
function levelsScale(preset: Preset) {
  return QUALITY[levels[preset]].scale;
}
