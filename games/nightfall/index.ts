import { defineGame, input, mix } from "@gamerr/kit";
import { center, create, distance, nearest, outcome, result, type State, sites, step } from "./sim.ts";
import { texts } from "./text/index.ts";
export default defineGame<State>({
  id: "nightfall",
  players: { min: 1, max: 8 },
  fillTo: 4,
  kind: "coop",
  color: "#ffa65b",
  minutes: 3,
  texts,
  create,
  step,
  result,
  outcome,
  controls(s, seat, lang) {
    const t = texts.in(lang),
      p = s.crew.find((p) => p.seat === seat)!;
    return {
      kind: "pad",
      stick: "xy",
      a: s.night ? t.shoot : t.gather,
      b: s.night ? t.flare : t.build,
      bOff: !(s.night ? p.flares : p.wood),
      note: `${t.wood} ${p.wood}  •  ${t.flares} ${p.flares}`,
    };
  },
  bot(s, seat, skill) {
    const p = s.crew.find((p) => p.seat === seat)!;
    const pace = { easy: 0.52, normal: 0.8, hard: 1 }[skill];
    let goal = center,
      b = false;
    let a = true;
    if (!s.night) {
      const wall = nearest(
        p,
        s.walls.filter((w) => w.hp < 6),
      );
      if (p.wood && wall) {
        goal = wall;
        b = true;
      } else if (p.flares < 3 && p.built >= s.round) {
        goal = nearest(
          p,
          sites.filter((o) => !o.wood),
        )!;
      } else if (wall)
        goal = nearest(
          p,
          sites.filter((o) => o.wood),
        )!;
    } else {
      const foe = nearest(center, s.foes);
      if (foe && distance(foe, center) < 305) goal = foe;
      const ready = mix(s.rng.s, seat, Math.floor(s.left / 90)) < { easy: 0.1, normal: 0.34, hard: 1 }[skill];
      a = ready;
      b = ready && !!foe && distance(p, foe) < 195 && (foe.boss || s.foes.length > 3);
    }
    const scale = pace / Math.max(14, distance(goal, p));
    return input({ x: (goal.x - p.x) * scale, y: (p.y - goal.y) * scale, a, pressedB: b });
  },
  loadView: () => import("./view.ts"),
});
