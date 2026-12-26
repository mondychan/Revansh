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
  randInt,
  rank,
  type Skill,
  STEP,
  shuffle,
} from "@gamerr/kit";

export const RULES = { cols: 9, rows: 5, period: 270, jump: 48, speed: 2.95 };
type Point = { x: number; y: number };
type Player = Point & {
  seat: number;
  vx: number;
  vy: number;
  jump: number;
  held: boolean;
  score: number;
  streak: number;
  saved: number;
  best: number;
  lot: number;
  hit: boolean;
};
export const KINDS = ["flood", "wind", "quake", "meteor", "lava"] as const;
export type Kind = (typeof KINDS)[number];
type Hazard = { kind: Kind; cells: number[] };
export interface State {
  rng: Rng;
  tick: number;
  round: number;
  rounds: number;
  players: Player[];
  high: boolean[];
  hazards: Hazard[];
  deck: Kind[];
}
const tiles = Array.from({ length: 45 }, (_, i) => i);
export const cell = (p: Point) => Math.floor(p.x) + 9 * Math.floor(p.y);
export function create(setup: MatchSetup): State {
  const rng = createRng(setup.seed);
  const starts = shuffle(rng, tiles);
  const s: State = {
    rng,
    tick: 0,
    round: 1,
    rounds: setup.length === "quick" ? 14 : 42,
    high: [],
    hazards: [],
    deck: [],
    players: setup.seats.map(({ id }, i) => ({
      seat: id,
      x: (starts[i]! % 9) + 0.5,
      y: Math.floor(starts[i]! / 9) + 0.5,
      vx: 0,
      vy: 0,
      jump: 0,
      held: false,
      score: 0,
      streak: 0,
      best: 0,
      saved: 0,
      lot: randInt(rng, 100000),
      hit: false,
    })),
  };
  forecast(s);
  return s;
}
export function affects(s: Readonly<State>, h: Hazard, i: number) {
  return h.kind === "flood" ? !s.high[i] : h.cells.includes(i);
}
function forecast(s: State) {
  // Rebuild at dawn. Every 3x3 neighbourhood has a nearby hill before the first quake.
  if (s.round % 7 === 1) s.high = tiles.map((i) => ((i % 9) + Math.floor(i / 9) * 2 + s.round) % 3 === 0);
  if (!s.deck.length) s.deck = shuffle(s.rng, KINDS);
  const first = s.deck.pop()!;
  const kinds = [first];
  if (s.round > 3 && s.round % 3 !== 1)
    kinds.push(
      shuffle(
        s.rng,
        KINDS.filter((k) => k !== first),
      )[0]!,
    );
  s.hazards = kinds.map((kind) => {
    const row = randInt(s.rng, 4),
      col = randInt(s.rng, 7);
    const cells =
      kind === "flood"
        ? []
        : kind === "wind"
          ? tiles.filter((i) => i % 9 >= col && i % 9 <= col + 2)
          : kind === "lava"
            ? tiles.filter((i) => Math.floor(i / 9) === row || i % 9 === col)
            : shuffle(s.rng, tiles).slice(0, kind === "quake" ? 23 : 16);
    return { kind, cells };
  });
  // Keep at least three unthreatened tiles for players without a timed jump.
  const shelters = shuffle(s.rng, tiles)
    .sort((a, b) => Number(s.high[b]) - Number(s.high[a]))
    .slice(0, 3);
  for (const i of shelters) {
    if (kinds.includes("flood")) s.high[i] = true;
    for (const h of s.hazards) h.cells = h.cells.filter((c) => c !== i);
  }
}
export function step(s: State, inputs: readonly Input[], emit: Emit) {
  if (s.tick === RULES.period) {
    if (s.round === s.rounds) return;
    s.tick = 0;
    s.round++;
    forecast(s);
  }
  s.tick++;
  const impact = s.tick === RULES.period;
  if (s.tick === RULES.period - 60) emit({ type: "alarm" });
  for (const p of s.players) {
    if (s.tick === 30) p.hit = false;
    const u = inputs[p.seat] ?? NO_INPUT;
    if (p.jump) p.jump--;
    if (u.pressedA && !p.jump && !u.b) p.jump = RULES.jump;
    p.held = u.b && !p.jump;
    const speed = p.held ? 0 : RULES.speed / Math.max(1, Math.hypot(u.x, u.y));
    p.vx = u.x * speed;
    p.vy = -u.y * speed;
    p.x = clamp(p.x + p.vx * STEP, 0.1, 8.9);
    p.y = clamp(p.y + p.vy * STEP, 0.1, 4.9);
    if (!impact) continue;
    const i = cell(p);
    p.hit = s.hazards.some(
      (h) =>
        affects(s, h, i) &&
        !(h.kind === "wind" && p.held) &&
        !((h.kind === "quake" || h.kind === "lava") && p.jump > 0),
    );
    if (p.hit) {
      p.streak = 0;
      emit({ type: "hit", seat: p.seat, buzz: [p.seat] });
    } else {
      p.saved++;
      p.streak++;
      p.best = Math.max(p.best, p.streak);
      p.score += 10 + Math.min(5, p.streak - 1);
    }
  }
  if (impact) {
    for (const h of s.hazards) if (h.kind === "quake") for (const i of h.cells) s.high[i] = false;
    emit({ type: "impact" });
  }
}
export function result(s: Readonly<State>) {
  if (s.round < s.rounds || s.tick < RULES.period) return null;
  return rank(
    s.players.map((p) => ({
      seat: p.seat,
      score: p.score,
      tiebreak: p.best * 100000 + p.lot,
      award: p.best >= 7 ? "rock" : p.saved >= 5 ? "grip" : "luck",
    })),
  );
}
export function soloOutcome(s: Readonly<State>): Outcome | null {
  if (s.round < s.rounds || s.tick < RULES.period) return null;
  const n = s.players[0]!.saved;
  const won = n >= (s.rounds * 5) / 7;
  return { won, id: won ? "clear" : "storm", stars: won ? (n === s.rounds ? 3 : 2) : 0 };
}
export function bot(s: Readonly<State>, seat: number, skill: Skill) {
  const p = s.players.find((a) => a.seat === seat)!;
  const i = cell(p),
    hard = skill === "hard";
  const delay = skill === "easy" ? 0.83 : hard ? 0.08 : 0.64;
  if (s.tick < RULES.period * (delay + mix(s.rng.s, seat, s.round) * 0.23)) return NO_INPUT;
  let best = Infinity,
    dx = 0,
    dy = 0;
  const threats = s.hazards.filter((h) => affects(s, h, i));
  if (!threats.length) return NO_INPUT;
  if (threats.every((h) => h.kind === "wind")) return input({ b: true });
  if (threats.every((h) => h.kind === "quake" || h.kind === "lava"))
    return input({ pressedA: s.tick > RULES.period - 24 && !p.jump });
  for (const c of tiles) {
    const x = (c % 9) + 0.5 - p.x,
      y = Math.floor(c / 9) + 0.5 - p.y;
    const d = x * x + y * y;
    if (d >= best || s.hazards.some((h) => affects(s, h, c))) continue;
    best = d;
    dx = x;
    dy = y;
  }
  const scale = (hard ? 1 : 0.84) / Math.max(0.1, Math.sqrt(best));
  return input({ x: dx * scale, y: -dy * scale });
}
