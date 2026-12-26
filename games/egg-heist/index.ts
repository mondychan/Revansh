import { defineGame, input, NO_INPUT } from "@gamerr/kit";
import { create, dist, near, result, type Spot, type State, soloOutcome, step } from "./sim.ts";
import { texts } from "./text/index.ts";
export default defineGame<State>({
  id: "egg-heist",
  texts,
  players: { min: 1, max: 8 },
  fillTo: 4,
  kind: "action",
  minutes: 3,
  color: "#ffaf38",
  create,
  step,
  result,
  soloOutcome,
  controls(s, seat, lang) {
    const t = texts.in(lang);
    const p = s.players.find((r) => r.seat === seat);
    if (!p) return { kind: "wait", title: t.title };
    return {
      kind: "pad",
      stick: "xy",
      a: p.load >= 3 && p.guard <= 210 ? t.risk : t.dash,
      aOff: p.dash > 0,
      b: p.load || s.players.length === 1 ? t.guard : t.steal,
      bOff: p.load ? p.guard > 0 : !s.players.some((o) => o !== p && o.score && !o.safe && near(o.home, p, 83)),
      note: p.load ? `${t.return}  +${p.load}` : t.hunt,
    };
  },
  bot(s, seat, skill) {
    const p = s.players.find((r) => r.seat === seat);
    if (!p) return NO_INPUT;
    let goal: Spot = p.home,
      steal = false;
    if (!p.load) {
      let best = Infinity;
      for (const e of s.eggs) {
        const cost = dist(p, e) / (skill === "easy" ? 1 : e.value);
        if (cost < best) {
          best = cost;
          goal = e;
        }
      }
      for (const o of s.players)
        if (o !== p && o.score && !o.safe && dist(p, o.home) < Math.min(190 ** 2, best)) {
          best = dist(p, o.home);
          goal = o.home;
          steal = true;
        }
    }
    const d = Math.sqrt(dist(p, goal));
    const pace = (skill === "hard" ? 1 : skill === "normal" ? 0.83 : 0.55) / Math.max(1, d);
    const burst = skill !== "easy" && d > 185 && !p.dash && (p.load < 3 || !p.guard);
    return input({
      x: (goal.x - p.x) * pace,
      y: (goal.y - p.y) * pace,
      pressedA: burst,
      pressedB: (steal && d < 80) || (burst && p.load >= 3),
    });
  },
  loadView: () => import("./view/index.ts"),
});
