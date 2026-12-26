import { defineGame, input, NO_INPUT, rand } from "@gamerr/kit";
import { create, neighbour, ready, result, type State, soloOutcome, step, task, visit } from "./sim.ts";
import { texts } from "./text/index.ts";
export default defineGame<State>({
  id: "garden-rush",
  texts,
  players: { min: 1, max: 8 },
  fillTo: 4,
  kind: "action",
  minutes: 3,
  color: "#85d543",
  create,
  step,
  result,
  soloOutcome,
  controls(s, seat, lang) {
    const i = s.players.findIndex((x) => x.seat === seat);
    const p = s.players[i];
    const t = texts.in(lang);
    if (!p) return { kind: "wait", title: t.title };
    const q = neighbour(s, i);
    const bed = visit(q, p.slot === 3);
    return {
      kind: "pad",
      stick: "x",
      a: t[task(p)],
      aOff: p.slot === 3 && !p.basket,
      b: q === p ? t.seed : p.slot === 3 ? t.pest : bed && !bed.bug && ready(bed) ? t.steal : t.help,
      bOff: !!p.cool || (q === p ? !!p.seeds : !bed),
      note: t.note(p.slot + 1, p.basket, Math.ceil(p.cool / 60)),
    };
  },
  bot(s, seat, skill, rng) {
    const i = s.players.findIndex((x) => x.seat === seat);
    const p = s.players[i];
    if (!p || rand(rng) > { easy: 0.023, normal: 0.06, hard: 0.15 }[skill]) return NO_INPUT;
    if (!p.cool && (s.players.length === 1 ? !p.seeds : visit(neighbour(s, i), p.slot === 3)))
      return input({ pressedB: true });
    const bed = p.beds[p.slot];
    const act = bed ? !bed.crop || bed.bug || ready(bed) || !bed.water : p.basket > 0;
    return act ? input({ pressedA: true }) : input({ x: 1 });
  },
  loadView: () => import("./view.ts"),
});
