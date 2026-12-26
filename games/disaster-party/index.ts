import { defineGame } from "@gamerr/kit";
import { bot, create, result, type State, soloOutcome, step } from "./sim.ts";
import { texts } from "./text/index.ts";
export default defineGame<State>({
  id: "disaster-party",
  texts,
  players: { min: 1, max: 8 },
  fillTo: 4,
  kind: "action",
  minutes: 3,
  color: "#ed7847",
  create,
  step,
  result,
  soloOutcome,
  bot,
  controls(s, seat, lang) {
    const p = s.players.find((r) => r.seat === seat),
      t = texts.in(lang);
    if (!p) return { kind: "wait", title: t.title };

    return {
      kind: "pad",
      stick: "xy",
      a: t.a,
      b: t.b,
      aOff: p.jump > 0,
      note: s.hazards.map((h) => t[h.kind]).join(" + "),
    };
  },
  loadView: () => import("./view.ts"),
});
