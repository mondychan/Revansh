import { defineGame } from "@gamerr/kit";
import { bot, create, result, type State, soloOutcome, step } from "./sim.ts";
import { texts } from "./text/index.ts";
export default defineGame<State>({
  id: "tsunami-escape",
  texts,
  players: { min: 1, max: 8 },
  fillTo: 4,
  kind: "action",
  minutes: 3,
  color: "#19b6b0",
  create,
  step,
  result,
  soloOutcome,
  bot,
  controls(s, seat, lang) {
    const p = s.players.find((r) => r.seat === seat),
      t = texts.in(lang);
    if (!p) return { kind: "wait", title: t.title };
    if (p.finish || p.lost) return { kind: "wait", title: p.finish ? t.home : t.lost, text: `${p.score}` };
    return {
      kind: "pad",
      stick: "xy",
      a: t.a,
      b: t.b,
      aOff: p.jump > 0,
      bOff: p.wait > 0,
      note: `${t.target}   ◆ ${p.bag}`,
    };
  },
  loadView: () => import("./view.ts"),
});
