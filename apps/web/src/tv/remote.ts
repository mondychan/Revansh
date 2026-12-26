import { InputBuffer, Match, STEP, type ToServer } from "@gamerr/kit";
import { Socket } from "../shared/socket.ts";
import { applyDelta, type Frame, type Header, memory, type ScreenChoice } from "./display.ts";
import { GAMES } from "./games.ts";
import { Session } from "./session.ts";

const key = "revansh.display";
export function selectScreen(choice?: ScreenChoice) {
  if (choice) sessionStorage.setItem(key, JSON.stringify(choice));
  else sessionStorage.removeItem(key);
  location.reload();
}
export function selectedScreen(): ScreenChoice | null {
  return JSON.parse(sessionStorage.getItem(key) ?? "null") as ScreenChoice | null;
}

// Only the server advances a match. Keep the Match identity stable so the view
// survives key frames when another display connects.
export class Remote extends Session {
  private meta?: Header;
  private readonly choice: ScreenChoice;
  pin = "";
  failure = "";
  screenId?: number;
  private time = 0;
  private readonly link: Socket;
  constructor(choice: ScreenChoice, origin?: string) {
    super(undefined, { store: memory(), socket: { outdated: false, send: () => {} } });
    this.choice = choice;
    const timeout = setTimeout(() => {
      if (!this.online && !this.failure) {
        this.failure = "timeout";
        this.link.close();
        this.onChange();
      }
    }, 10000);
    this.link = new Socket(
      () => ({ t: "screen", ...choice }),
      (message) => {
        if (message.t === "error") {
          this.failure =
            message.error === "full"
              ? this.choice.pin
                ? "screens"
                : "capacity"
              : message.error === "no-room" && this.pin
                ? "expired"
                : message.error;
          this.online = false;
          this.match = null;
          this.phase = "connecting";
          this.people.fill(null);
          this.code = "";
          this.pin = "";
          this.menuOpen = false;
          this.events = [];
          sessionStorage.removeItem(key);
          this.link.close();
          this.onChange();
        }
        if (message.t === "display") {
          clearTimeout(timeout);
          if (message.screen !== undefined) this.screenId = message.screen;
          this.show(message.data as Frame);
        }
      },
      (online) => {
        this.online = false;
        if (!online) this.onChange();
      },
      origin,
    );
  }
  override get changedRules() {
    return this.meta?.rules ?? [];
  }
  override get roomLang() {
    return this.meta?.roomLang ?? null;
  }
  override get howSeconds() {
    return this.meta?.how ?? 20;
  }
  override reportFrames(message: Extract<ToServer, { t: "frames" }>) {
    this.link.send(message);
  }
  override tick(dt: number) {
    if (!this.online || this.menuOpen || (this.phase === "playing" && this.paused)) return;
    if (!this.uneven) this.timer = Math.max(0, this.timer - dt);
    this.ahead = Math.min(STEP, (performance.now() - this.time) / 1000);
  }
  private show(frame: Frame) {
    const info = frame.info;
    if (info) {
      this.online = true;
      this.meta = info;
      this.pin = info.pin;
      if (this.choice.pin !== info.pin || this.choice.screen !== this.screenId) {
        this.choice.screen = this.screenId;
        this.choice.pin = info.pin;
        sessionStorage.setItem(key, JSON.stringify(this.choice));
      }

      this.hostSeat = info.host;
      this.game = GAMES.find((g) => g.id === info.game) ?? this.game;
      const { phase, lang, code, bots, length, muted, menuOpen, paused, result } = info;
      Object.assign(this, { phase, lang, code, bots, length, muted, menuOpen, paused, result });
      this.wishes.clear();
      for (const [seat, id] of info.wishes) this.wishes.set(seat, id);
      this.people = info.people.map((p) => {
        if (!p) return null;
        const old = this.people[p.seat];
        if (old && p.hopped > old.hopped) this.onHop(p.seat);
        return { ...p, typed: p.name, since: Date.now(), input: new InputBuffer(), direct: null, sent: "", lang: null };
      });
      if (phase === "lobby") {
        this.match = null;
        this.events = [];
      }
    }
    if (frame.delays)
      for (const [seat, delay] of frame.delays) {
        const person = this.people[seat];
        if (person) {
          person.delay = delay;
          // Multi-screen hosts forward only the smoothed phone-to-server delay.
          this.onPing?.(person, delay);
        }
      }
    if (frame.timer !== undefined) this.timer = frame.timer;
    if (frame.setup) {
      const old = this.match;
      if (
        !old ||
        old.setup.seed !== frame.setup.seed ||
        old.game !== this.game ||
        JSON.stringify(old.setup.seats) !== JSON.stringify(frame.setup.seats)
      ) {
        this.match = new Match(this.game, frame.setup, "normal", frame.state);
        this.events = [];
      }
      Object.assign(this.match as object, { state: frame.state });
    }
    if (this.match && frame.step !== undefined) {
      this.time = performance.now();
      this.match.steps = frame.step;
      this.match.result = this.result;
      if (frame.changes !== undefined) applyDelta(this.match.state, frame.changes);
      if (frame.events) this.events.push(...frame.events);
      if (this.events.length > 256) this.events.splice(0, this.events.length - 256);
    }
    if (info) this.onChange();
  }
}
