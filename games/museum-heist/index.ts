import { defineGame, input, mix } from "@gamerr/kit";
import { atBeam, create, distance, exit, lockable, result, type State, soloOutcome, step } from "./sim.ts";
import { texts } from "./text/index.ts";
export default defineGame<State>({
  id: "museum-heist",
  players: { min: 1, max: 8 },
  fillTo: 4,
  kind: "action",
  color: "#48e0c3",
  minutes: 3,
  texts,
  create,
  step,
  result,
  soloOutcome,
  controls(s, seat, lang) {
    const t = texts.in(lang),
      p = s.players.find((p) => p.seat === seat)!;
    const thief = seat === s.thief;
    const door = s.doors.some((d) => !d.lock && !d.open && distance(d, p) < 82);
    return {
      kind: "pad",
      stick: "xy",
      a: door ? t.open : thief ? t.steal : t.tag,
      b: thief ? t.cloak : lockable(s, p) ? t.lock : atBeam(p) ? t.alarm : t.trap,
      bOff: p.wait > 0,
      note: thief ? (s.loot ? t.run : t.thief) : t.guard,
    };
  },
  bot(s, seat, skill) {
    const p = s.players.find((p) => p.seat === seat)!;
    const thief = s.players.find((p) => p.seat === s.thief)!;
    const sign = mix(s.rng.s, s.round, seat) > 0.5 ? 1 : -1;
    const retreat = skill === "normal" && mix(s.rng.s, seat, s.round, 8) < 0.45 ? sign : -sign;
    const risk = skill === "hard" ? 1 : skill === "normal" ? 0.82 : 0.55;
    const danger =
      s.players.length === 1
        ? distance(p, s.drone)
        : Math.min(...s.players.filter((o) => o !== p).map((o) => distance(o, p)));
    let goal = p === thief ? (s.loot ? exit : s.jewels[sign > 0 ? 2 : 0]!) : thief;
    const door = s.doors
      .filter(
        (d) =>
          (d.x - p.x) * (d.x - goal.x) < 0 &&
          Math.sign(d.y) === (p === thief ? (s.loot ? retreat : sign) : Math.sign(goal.y) || sign),
      )
      .sort((a, b) => distance(a, p) - distance(b, p))[0];
    if (door) {
      goal = { x: door.x + Math.sign(goal.x - p.x) * 35, y: door.y };
    } else if (Math.abs(Math.abs(p.x) - 250) < 24) {
      goal = { x: p.x + Math.sign(goal.x - p.x) * 50, y: p.y };
    }
    const speed = risk / Math.max(distance(p, goal), 5);
    const use =
      p === thief
        ? danger < (skill === "normal" && s.loot && mix(s.rng.s, seat, s.round, 91) < 0.5 ? 52 : 110) ||
          (s.players.length === 1 && !s.loot && p.x > -160 && p.x < -100)
        : distance(p, thief) < 175;
    return input({
      x: (goal.x - p.x) * speed,
      y: (p.y - goal.y) * speed,
      a: true,
      pressedB: !p.wait && use && skill !== "easy",
    });
  },
  loadView: () => import("./view.ts"),
});
