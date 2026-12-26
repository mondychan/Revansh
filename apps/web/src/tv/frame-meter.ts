import type { TVPerformance } from "../../../tv-webos/performance.ts";
import type { Session } from "./session.ts";

// Wall time spent in the frame callback excludes asynchronous GPU work.
export class FrameMeter {
  private readonly session: Session;
  private readonly panel: HTMLElement | null;
  private start = 0;
  private last = 0;
  private frames = 0;
  private busy = 0;
  private worst = 0;
  private updated = 0;
  private phase = "";
  private readonly tv?: TVPerformance;
  constructor(session: Session, panel: HTMLElement | null, tv?: TVPerformance) {
    this.tv = tv;
    if (tv)
      document.addEventListener("visibilitychange", () => {
        this.phase = "";
        this.reset(performance.now());
      });
    this.session = session;
    this.panel = panel;
  }
  record(now: number, end: number) {
    const s = this.session;
    if (document.hidden || !s.online || (this.tv ? !this.phase : this.phase !== s.phase) || now - this.last > 15000) {
      this.phase = this.tv && (document.hidden || !s.online) ? "" : s.phase;
      this.reset(end);
      return;
    }
    this.tv?.frame(end - this.last, end, s.phase, s.match?.state);
    this.frames++;
    this.busy += end - now;
    this.worst = Math.max(this.worst, end - this.last);
    this.last = end;
    const duration = end - this.start;
    if (this.panel && !this.panel.hidden && duration > 300 && end - this.updated >= 1000) {
      this.updated = end;
      const lines = [
        `${Math.round((1000 * this.frames) / duration)} FPS   ·   Frame work ${Math.round((100 * this.busy) / duration)}%`,
        `Longest frame ${Math.round(this.worst)} ms`,
      ];
      if (this.tv) lines.unshift(...this.tv.status(end));
      for (const p of s.players) {
        const link = p.direct?.open ? "WebRTC" : "WebSocket";
        const delay = p.delay === null ? "…" : `${Math.round(p.delay)} ms`;
        lines.push(`P${p.seat + 1}   ${link}   ${delay}`);
      }
      this.panel.textContent = lines.join("\n");
    }
    if (duration >= 5000) {
      s.reportFrames({
        t: "frames",
        ...(this.tv && { webos: this.tv.report(s, (1000 * this.frames) / duration) }),
        frames: this.frames,
        duration: Math.round(duration),
        busy: Math.round(this.busy),
        worst: Math.round(this.worst),
      });
      this.reset(end);
    }
  }
  private reset(at: number) {
    this.tv?.reset();
    this.last = this.start = at;
    this.frames = this.busy = this.worst = 0;
  }
}
