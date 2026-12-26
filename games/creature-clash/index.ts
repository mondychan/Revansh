import { defineGame, input, NO_INPUT, randInt } from "@gamerr/kit";
import { choice, create, dist, result, type State, soloOutcome, step, target } from "./sim.ts";
import { texts } from "./text/index.ts";
export default defineGame<State>({
  id: "creature-clash",
  texts,
  players: { min: 1, max: 8 },
  fillTo: 4,
  kind: "action",
  minutes: 3,
  color: "#ab86fa",
  create,
  step,
  result,
  soloOutcome,
  controls(s, seat, lang) {
    const t = texts.in(lang);
    const p = s.fighters.find((f) => f.seat === seat);
    if (!p) return { kind: "wait", title: t.title };
    if (s.phase === "pick")
      return {
        kind: "choices",
        id: choice(s),
        title: t.pick,
        picked: p.kind < 0 ? undefined : p.kind,
        options: t.names.map((text, k) => ({ text, detail: t.details[k] })),
      };
    if (s.phase !== "fight" || !p.hp)
      return { kind: "wait", title: !p.hp ? t.out : s.winner === seat ? t.win : `${t.round} ${s.round}` };
    return {
      kind: "pad",
      stick: "xy",
      a: t.shot,
      b: t.moves[p.kind],
      bOff: p.cool > 0,
      note: `${t.names[p.kind]}  ♥ ${p.hp}`,
    };
  },
  bot(s, seat, skill, rng) {
    const p = s.fighters.find((f) => f.seat === seat);
    if (!p?.hp) return NO_INPUT;
    if (s.phase === "pick" && p.kind < 0)
      return input({ actions: [{ type: "choice", id: choice(s), value: randInt(rng, 3) }] });
    if (s.phase !== "fight") return NO_INPUT;
    const rival = target(s, p);
    if (!rival) return NO_INPUT;
    const d = Math.sqrt(dist(p, rival));
    const item = s.items.find((i) => dist(p, i) < 340 ** 2 && (!i.heart || p.hp < 75));
    const goal = skill !== "easy" && item ? item : d > 400 ? rival : { x: 0, y: 0 };
    const dx = goal.x - p.x,
      dy = goal.y - p.y;
    const angle = Math.atan2(dy, dx) + (skill === "hard" && !item ? Math.sin(s.ticks * 0.032 + p.lot * 6) * 1.25 : 0);
    const speed = skill === "easy" ? 0.45 : skill === "hard" ? 1 : 0.72;
    return input({
      x: Math.cos(angle) * speed,
      y: Math.sin(angle) * speed,
      a: d < (skill === "easy" ? 305 : 860),
      pressedB: skill !== "easy" && d < (p.kind === 1 ? 238 : 480),
    });
  },
  loadView: () => import("./view/index.ts"),
});
