import {
  clamp,
  createRng,
  type Emit,
  type Input,
  type MatchSetup,
  NO_INPUT,
  type Outcome,
  type Rng,
  rand,
  randRange,
  rank,
  STEP,
  shuffle,
  TAU,
} from "@gamerr/kit";
export interface Spot {
  x: number;
  y: number;
}
export interface Egg extends Spot {
  value: number;
}
export interface Runner extends Spot {
  seat: number;
  home: Spot;
  vx: number;
  vy: number;
  score: number;
  load: number;
  delivered: number;
  helpers: number;
  dash: number;
  guard: number;
  safe: number;
  last: number;
  lot: number;
  steals: number;
}
export interface State {
  rng: Rng;
  players: Runner[];
  ticks: number;
  goal: number;
  eggs: Egg[];
}
export const dist = (a: Spot, b: Spot) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
export const near = (a: Spot, b: Spot, r: number) => dist(a, b) <= r * r;
export function create(setup: MatchSetup): State {
  const rng = createRng(setup.seed);
  const start = rand(rng) * TAU;
  const players = shuffle(rng, setup.seats)
    .map(({ id }, i) => {
      const angle = start + (TAU * i) / setup.seats.length;
      const home = { x: 740 * Math.cos(angle), y: 315 * Math.sin(angle) };
      return {
        ...home,
        home,
        seat: id,
        vx: 0,
        vy: 0,
        score: 0,
        load: 0,
        delivered: 0,
        helpers: 0,
        dash: 0,
        guard: 0,
        safe: 0,
        last: 0,
        lot: rand(rng),
        steals: 0,
      };
    })
    .sort((a, b) => a.seat - b.seat);
  const quick = setup.length === "quick";
  const state: State = { rng, players, ticks: (quick ? 55 : 180) * 60, goal: quick ? 40 : 140, eggs: [] };
  for (let i = 0; i < 6 + players.length; i++) state.eggs.push(spawn(state));
  return state;
}
function spawn(s: State): Egg {
  const roll = rand(s.rng);
  const value = roll < 0.16 ? 5 : roll < 0.53 ? 3 : 1;
  let egg: Egg;
  let tries = 0;
  do {
    egg = { x: randRange(s.rng, -550, 550), y: randRange(s.rng, -245, 245), value };
  } while (++tries < 40 && (s.players.some((p) => near(p.home, egg, 165)) || s.eggs.some((e) => near(e, egg, 85))));
  return egg;
}
function closest(s: State, target: Spot, radius: number, eligible: (p: Runner) => boolean) {
  let winner: Runner | undefined;
  let best = radius ** 2;
  for (const p of s.players) {
    const d = dist(target, p);
    if (d > best || !eligible(p)) continue;
    if (!winner || d < best || p.lot > winner.lot) {
      winner = p;
      best = d;
    }
  }
  return winner;
}
export function step(s: State, inputs: readonly Input[], emit: Emit) {
  if (s.ticks <= 0) return;
  for (const p of s.players) {
    const i = inputs[p.seat] ?? NO_INPUT;
    p.safe = Math.max(0, p.safe - 1);
    p.dash = Math.max(0, p.dash - 1);
    p.guard = Math.max(0, p.guard - 1);
    const n = Math.max(1, Math.hypot(i.x, i.y));
    if (i.pressedB && p.load && p.guard === 0) {
      p.guard = 270;
      emit({ type: "guard", seat: p.seat, x: p.x, y: p.y });
    }
    if (i.pressedA && p.dash === 0 && n > 0 && (i.x || i.y)) {
      p.dash = 108;
      const crack = p.load >= 3 && p.guard <= 210;
      if (crack) p.load = 0;
      emit({ type: crack ? "crack" : "dash", seat: p.seat, x: p.x, y: p.y, buzz: [p.seat] });
    }
    const speed = (p.dash > 95 ? 870 : 385 - 38 * p.load + 24 * p.helpers) / n;
    p.vx = i.x * speed;
    p.vy = i.y * speed;
    p.x = clamp(p.x + p.vx * STEP, -845, 845);
    p.y = clamp(p.y + p.vy * STEP, -365, 365);
    if (p.load && near(p, p.home, 79)) {
      p.score += p.load;
      p.delivered++;
      p.last = s.ticks;
      emit({ type: "bank", seat: p.seat, x: p.x, y: p.y, text: String(p.load), buzz: [p.seat] });
      p.load = 0;
      if (p.delivered % 3 === 0 && p.helpers < 3) {
        p.helpers++;
        emit({ type: "hatch", seat: p.seat, x: p.x, y: p.y });
      }
    }
  }
  for (const owner of s.players) {
    if (owner.safe || owner.score < 1) continue;
    const thief = closest(s, owner.home, 83, (p) => p !== owner && !p.load && !!inputs[p.seat]?.pressedB);
    if (!thief) continue;
    owner.score--;
    owner.safe = 210 + owner.helpers * 60;
    thief.load = 1;
    thief.steals++;
    emit({ type: "steal", seat: thief.seat, x: thief.x, y: thief.y, buzz: [owner.seat, thief.seat] });
  }
  for (let k = 0; k < s.eggs.length; k++) {
    const egg = s.eggs[k]!;
    const p = closest(s, egg, 61, (r) => !r.load && near(r, egg, 40 + 7 * r.helpers));
    if (!p) continue;
    p.load = egg.value;
    emit({ type: "grab", seat: p.seat, x: egg.x, y: egg.y, buzz: [p.seat] });
    s.eggs[k] = spawn(s);
  }
  s.ticks--;
}
export function result(s: Readonly<State>) {
  if (s.ticks > 0) return null;
  return rank(
    s.players.map((p) => ({
      seat: p.seat,
      score: p.score,
      tiebreak: p.last + p.lot,
      award: p.steals ? "thief" : p.helpers ? "brood" : "runner",
    })),
  );
}
export function soloOutcome(s: Readonly<State>): Outcome | null {
  if (s.ticks || s.players.length !== 1) return null;
  const n = s.players[0]!.score;
  return n >= s.goal
    ? { id: "full", won: true, stars: n >= s.goal * 1.5 ? 3 : n >= s.goal * 1.25 ? 2 : 1 }
    : { id: "short", won: false, stars: 0 };
}
