import { defineGame, input, NO_INPUT, rand } from "@gamerr/kit";
import { create, outcome, result, type State, step } from "./sim.ts";
import { texts } from "./text/index.ts";
export default defineGame<State>({
  id: "factory-frenzy",
  texts,
  players: { min: 1, max: 8 },
  fillTo: 4,
  kind: "coop",
  minutes: 3,
  color: "#ff9e38",
  create,
  step,
  result,
  outcome,
  controls(s, seat, lang) {
    const p = s.line.find((x) => x.seat === seat);
    const t = texts.in(lang);
    if (!p) return { kind: "wait", title: t.title };
    return {
      kind: "pad",
      stick: "none",
      a: t.flip,
      b: t.fix,
      aOff: p.broken,
      bOff: !p.broken,
      note: p.broken ? t.jam : t.route(p.up ? "▲" : "▼", p.part.up ? "▲" : "▼"),
    };
  },
  bot(s, seat, skill, rng) {
    if (s.left !== 55 && s.left !== 25) return NO_INPUT;
    const p = s.line.find((x) => x.seat === seat);
    if (!p) return NO_INPUT;
    const miss = { easy: 0.43, normal: 0.15, hard: 0.01 }[skill];
    if (s.left === 55) return p.broken && rand(rng) >= miss ? input({ pressedB: true }) : NO_INPUT;
    return !p.broken && p.part.up !== p.up && rand(rng) >= miss ? input({ pressedA: true }) : NO_INPUT;
  },
  loadView: () => import("./view.ts"),
});
