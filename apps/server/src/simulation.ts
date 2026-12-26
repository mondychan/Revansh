import { type FromServer, STEP, type ToServer } from "@gamerr/kit";
import { applyDelta, difference, type Frame, header, memory } from "../../web/src/tv/display.ts";
import { Session } from "../../web/src/tv/session.ts";

export function createSimulation(pin: string, send: (m: ToServer) => void) {
  const session = new Session(undefined, { store: memory(), socket: { outdated: false, send } });
  session.online = true;
  let dirty = true;
  let baseline: unknown;
  let match: Session["match"] = null;
  let elapsed = 0;
  let sinceHeader = 0;
  let paused = false;
  const delays = new Map<number, number>();
  session.onChange = () => {
    dirty = true;
  };
  session.onHop = () => {
    dirty = true;
    return false;
  };
  return {
    screens(ids: number[]) {
      session.displayIds = ids.sort((a, b) => a - b);
    },
    receive(message: FromServer, screen?: number) {
      if (message.t === "seat" && message.state === "on") {
        if (screen === undefined) session.byDisplay.delete(message.seat);
        else session.byDisplay.set(message.seat, screen);
      }
      session.receive(message);
      if (
        message.t === "from" &&
        message.d &&
        typeof message.d === "object" &&
        "k" in message.d &&
        message.d.k === "p"
      ) {
        const delay = session.people[message.seat]?.delay;
        if (delay != null) delays.set(message.seat, delay);
      }
    },
    get untilStep() {
      return (STEP - session.ahead) * 1000;
    },
    get playing() {
      return session.phase === "playing" && !session.menuOpen && !session.paused;
    },
    tick(dt: number, visible: boolean, fresh: boolean): Frame | null {
      session.tick(dt, !visible);
      elapsed += dt;
      sinceHeader += dt;
      const running = session.phase === "playing" && !session.menuOpen && !session.paused;
      const timed = session.phase === "how" || session.phase === "countdown";
      const changed = match !== session.match;
      const full = changed || fresh;
      const info = dirty || full || paused !== session.paused;
      if (!visible) return null;
      const slow = session.game.kind === "talk" || session.game.kind === "quiz";
      if (
        !info &&
        !delays.size &&
        !(timed && sinceHeader >= 0.5) &&
        !(running && (!slow || elapsed >= 0.065 || session.events.length))
      )
        return null;
      const frame: Frame = {};
      if (delays.size) {
        frame.delays = [...delays];
        delays.clear();
      }
      if (info) frame.info = header(session, pin);
      if (timed) {
        frame.timer = session.timer;
        sinceHeader = 0;
      }
      match = session.match;
      if (match) {
        if (full) {
          const { seats, seed, length, lang } = match.setup;
          frame.setup = { seats, seed, length, lang };
          baseline = structuredClone(match.state);
          frame.state = match.state;
        } else {
          const patch = difference(baseline, match.state);
          if (patch !== undefined) {
            frame.changes = patch;
            baseline = applyDelta(baseline, patch, true);
          }
        }
        if (session.events.length) frame.events = session.events;
        if (full || frame.changes !== undefined || frame.events) frame.step = match.steps;
      } else baseline = undefined;
      elapsed = 0;
      dirty = false;
      paused = session.paused;
      session.events = [];
      return Object.keys(frame).length ? frame : null;
    },
  };
}
