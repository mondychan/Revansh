import {
  clamp,
  createRng,
  type Emit,
  type Input,
  input,
  type MatchSetup,
  mix,
  NO_INPUT,
  type Outcome,
  type Rng,
  randRange,
  rank,
  type Skill,
  STEP,
  shuffle,
} from "@gamerr/kit";

export const RULES = { ticks: 1200, speed: 2.75, jump: 42, rope: 300, summit: 27, width: 30 };
interface Point {
  x: number;
  y: number;
}
interface Runner extends Point {
  seat: number;
  vx: number;
  vy: number;
  jump: number;
  wait: number;
  boost: number;
  bag: number;
  score: number;
  escaped: number;
  finish: number;
  time: number;
  help: number;
  lost: boolean;
  lot: number;
}
export interface State {
  rng: Rng;
  tick: number;
  round: number;
  rounds: number;
  players: Runner[];
  summit: number;
  reefs: { x: number; gap: number }[];
  pearls: (Point & { taken: number })[];
}
export function create(setup: MatchSetup): State {
  const rng = createRng(setup.seed);
  const s: State = {
    rng,
    tick: 0,
    round: 1,
    rounds: setup.length === "quick" ? 3 : 9,
    summit: 6,
    reefs: [],
    pearls: [],
    players: setup.seats.map(({ id }) => ({
      seat: id,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      jump: 0,
      wait: 0,
      boost: 0,
      bag: 0,
      score: 0,
      escaped: 0,
      finish: 0,
      time: 0,
      help: 0,
      lost: false,
      lot: randRange(rng, 0, 1),
    })),
  };
  course(s);
  return s;
}
function course(s: State) {
  s.tick = 0;
  s.summit = randRange(s.rng, 2.1, 9.9);
  s.reefs = Array.from({ length: 4 }, (_, i) => ({
    x: 6 + 5.4 * i + randRange(s.rng, -0.65, 0.65),
    gap: randRange(s.rng, 2, 10),
  }));
  s.pearls = Array.from({ length: 10 }, (_, i) => ({ x: 3.3 + i * 2.35, y: randRange(s.rng, 1, 11), taken: 0 }));
  const lanes = shuffle(s.rng, s.players);
  lanes.forEach((p, i) => {
    Object.assign(p, {
      x: 1,
      y: ((i + 0.5) * 12) / lanes.length,
      vx: 0,
      vy: 0,
      bag: 0,
      finish: 0,
      lost: false,
      wait: 0,
      jump: 0,
      boost: 0,
    });
  });
}
export const shore = (s: Readonly<State>) => -3 + 33 * Math.max(0, (s.tick - 120) / 1080);
const active = (p: Runner) => !p.finish && !p.lost;
export function step(s: State, inputs: readonly Input[], emit: Emit) {
  if (s.tick === RULES.ticks) {
    if (s.round >= s.rounds) return;
    s.round++;
    course(s);
  }
  s.tick++;
  // Resolve every tow from the pre-move positions, so a chain cannot drag the same runner twice.
  for (const p of s.players) {
    if (!active(p)) continue;
    if (p.wait) p.wait--;
    if (!p.wait && inputs[p.seat]?.pressedB) {
      p.wait = RULES.rope;
      p.boost = 50;
      for (const other of s.players)
        if (other !== p && active(other) && Math.hypot(p.x - other.x, p.y - other.y) < 3.2) {
          other.boost = 50;
          p.help++;
        }
      emit({ type: "tow", seat: p.seat });
    }
  }
  for (const p of s.players) {
    if (!active(p)) continue;
    const u = inputs[p.seat] ?? NO_INPUT;
    if (p.jump) p.jump--;
    if (!p.jump && u.pressedA) p.jump = RULES.jump;
    const speed = (RULES.speed * (p.boost ? 1.65 : 1)) / Math.max(1, Math.hypot(u.x, u.y));
    if (p.boost) p.boost--;
    p.vx = u.x * speed;
    p.vy = -u.y * speed;
  }
  // Compute blocking from the same pre-move positions for every runner.
  for (const p of s.players) {
    if (!active(p)) continue;
    if (
      p.vx > 0 &&
      !p.jump &&
      !p.boost &&
      s.players.some(
        (q) =>
          active(q) && !q.jump && !q.boost && q.x > p.x && q.x - p.x < 0.84 && Math.hypot(q.x - p.x, q.y - p.y) < 0.84,
      )
    )
      p.vx *= 0.3;
  }
  for (const p of s.players) {
    if (!active(p)) continue;
    p.y = clamp(p.y + p.vy * STEP, 0.45, 11.55);
    let x = clamp(p.x + p.vx * STEP, 0.4, 29.5);
    if (p.jump < 6 || p.jump > 36)
      for (const r of s.reefs) {
        if (Math.abs(p.y - r.gap) < 1.36) continue;
        if (p.x < r.x && x >= r.x - 0.18) x = Math.min(x, r.x - 0.18);
        if (p.x > r.x && x <= r.x + 0.18) x = Math.max(x, r.x + 0.18);
      }
    p.x = x;
    for (const gem of s.pearls)
      if (!(gem.taken & (1 << p.seat)) && Math.abs(gem.x - p.x) < 0.77 && Math.hypot(gem.x - p.x, gem.y - p.y) < 0.77) {
        gem.taken |= 1 << p.seat;
        p.bag++;
        emit({ type: "gem", seat: p.seat, buzz: [p.seat], power: 0.22 });
      }
    if (x >= RULES.summit && Math.abs(p.y - s.summit) <= 1.85) {
      p.finish = s.tick;
      p.escaped++;
      p.time += s.tick;
      p.score += 5 + p.bag * 2;
      emit({ type: "safe", seat: p.seat, buzz: [p.seat] });
    } else if (x <= shore(s)) {
      p.lost = true;
      emit({ type: "splash", seat: p.seat, buzz: [p.seat] });
    }
  }
  // Keep a short respite after the last finish.
  if (s.tick < RULES.ticks - 120 && s.players.every((p) => !active(p))) s.tick = RULES.ticks - 120;
}
export function result(s: Readonly<State>) {
  if (s.round < s.rounds || s.tick < RULES.ticks) return null;
  return rank(
    s.players.map((p) => ({
      seat: p.seat,
      score: p.score,
      tiebreak: p.escaped * 20000 - p.time + p.lot,
      award: p.help ? "rope" : p.score > p.escaped * 9 ? "pearls" : "surf",
    })),
  );
}
export function soloOutcome(s: Readonly<State>): Outcome | null {
  if (s.round < s.rounds || s.tick < RULES.ticks) return null;
  const n = s.players[0]!.escaped;
  const won = n >= Math.ceil((s.rounds * 2) / 3);
  return { id: won ? "safe" : "wet", won, stars: won ? (n === s.rounds ? 3 : 2) : 0 };
}
export function bot(s: Readonly<State>, seat: number, skill: Skill) {
  const p = s.players.find((r) => r.seat === seat)!;
  if (!active(p)) return NO_INPUT;
  const hard = skill === "hard",
    easy = skill === "easy";
  const reef = s.reefs.find((r) => r.x > p.x);
  let goal: Point = reef && !hard ? { x: reef.x + 0.2, y: reef.gap } : { x: 28, y: s.summit };
  const danger = shore(s) > p.x - 3 || s.tick > 915;
  if (!danger && !easy) {
    const reach = hard ? 5 : 2 + mix(s.rng.s, seat, s.round) * 1.8;
    const gem = s.pearls.find((g) => !(g.taken & (1 << seat)) && g.x > p.x - 0.2 && Math.abs(g.y - p.y) < reach);
    if (gem) goal = gem;
  }
  let dx = goal.x - p.x,
    dy = goal.y - p.y;
  if (reef && reef.x - p.x < 0.24 && Math.abs(p.y - reef.gap) > 1.3 && p.jump < 6) {
    dx = 0.1;
    dy = reef.gap - p.y;
  }
  const pace = easy ? 0.77 : hard ? 1 : 0.94;
  const d = Math.max(0.1, Math.hypot(dx, dy)) / pace;
  return input({
    x: dx / d,
    y: -dy / d,
    pressedA: !!reef && reef.x - p.x < 0.78 && !easy && !p.jump,
    pressedB: !easy && p.wait === 0 && (danger || dx > 2),
  });
}
