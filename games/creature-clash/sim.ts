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
  randInt,
  rank,
  STEP,
  shuffle,
  TAU,
} from "@gamerr/kit";
export interface Spot {
  x: number;
  y: number;
}
export interface Fighter extends Spot {
  seat: number;
  kind: number;
  hp: number;
  vx: number;
  vy: number;
  cool: number;
  fire: number;
  boost: number;
  shield: number;
  hit: number;
  lot: number;
  wins: number;
  damage: number;
  survival: number;
}
interface Shot extends Spot {
  vx: number;
  vy: number;
  owner: number;
  life: number;
  power: number;
}
export interface State {
  rng: Rng;
  fighters: Fighter[];
  shots: Shot[];
  items: (Spot & { heart: boolean })[];
  phase: "pick" | "fight" | "break" | "done";
  round: number;
  rounds: number;
  ticks: number;
  winner: number;
}
export const dist = (a: Spot, b: Spot) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
export const radius = (s: Readonly<State>) => Math.min(1, 0.17 + s.ticks / 1800);
export const choice = (s: Readonly<State>) => `pick${s.round}`;
function reset(s: State) {
  s.phase = "pick";
  s.ticks = 420;
  s.shots = [];
  s.items = [];
  const start = rand(s.rng) * TAU;
  shuffle(s.rng, s.fighters).forEach((p, i) => {
    const angle = start + (TAU * i) / s.fighters.length;
    Object.assign(p, {
      x: 660 * Math.cos(angle),
      y: 310 * Math.sin(angle),
      kind: p.seat < 0 ? randInt(s.rng, 3) : -1,
      hp: p.seat < 0 ? 55 : 100,
      vx: 0,
      vy: 0,
      cool: 0,
      fire: 0,
      boost: 0,
      shield: 0,
      hit: 0,
      lot: rand(s.rng),
    });
  });
}
export function create(setup: MatchSetup): State {
  const seats = setup.seats.map((p) => p.id);
  if (seats.length === 1) seats.push(-1, -2, -3);
  const fighters = seats.map((seat) => ({ seat, wins: 0, damage: 0, survival: 0 }) as Fighter);
  const s: State = {
    rng: createRng(setup.seed),
    fighters,
    shots: [],
    items: [],
    phase: "pick",
    round: 1,
    rounds: setup.length === "quick" ? 1 : 4,
    ticks: 0,
    winner: -1,
  };
  reset(s);
  return s;
}
export function target(s: Readonly<State>, p: Fighter) {
  let best: Fighter | undefined;
  let d = Infinity;
  for (const other of s.fighters) {
    if (other === p || other.hp <= 0 || (p.seat < 0 && other.seat < 0)) continue;
    const r = dist(p, other);
    if (r < d || (r === d && other.lot > (best?.lot ?? 0))) {
      best = other;
      d = r;
    }
  }
  return best;
}
function fire(s: State, p: Fighter, angle: number, power: number) {
  const speed = p.seat < 0 ? 365 : 575;
  s.shots.push({
    x: p.x,
    y: p.y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    life: 100,
    power,
    owner: p.seat,
  });
}
export function step(s: State, inputs: readonly Input[], emit: Emit) {
  if (s.phase === "done") return;
  s.ticks--;
  if (s.phase === "break") {
    if (s.ticks <= 0) {
      if (s.round === s.rounds) s.phase = "done";
      else {
        s.round++;
        reset(s);
      }
    }
    return;
  }
  if (s.phase === "pick") {
    for (const p of s.fighters) {
      if (p.kind >= 0) continue;
      for (const a of inputs[p.seat]?.actions ?? [])
        if (a.type === "choice" && a.id === choice(s) && Number.isInteger(a.value) && a.value >= 0 && a.value < 3) {
          p.kind = a.value;
          break;
        }
    }
    if (!s.ticks || (s.ticks <= 300 && s.fighters.every((p) => p.kind >= 0))) {
      for (const p of s.fighters) if (p.kind < 0) p.kind = randInt(s.rng, 3);
      s.phase = "fight";
      s.ticks = 3000;
      emit({ type: "go" });
    }
    return;
  }
  const living = s.fighters.filter((p) => p.hp > 0);
  const commands = living.map((p) => {
    if (p.seat >= 0) return inputs[p.seat] ?? NO_INPUT;
    const prey = target(s, p);
    if (!prey) return NO_INPUT;
    const d = Math.sqrt(dist(p, prey));
    const speed = d > 280 ? 0.58 / d : 0;
    return { ...NO_INPUT, x: (prey.x - p.x) * speed, y: (prey.y - p.y) * speed, a: d < 540, pressedB: d < 175 };
  });
  living.forEach((p, k) => {
    const i = commands[k]!;
    p.survival++;
    for (const key of ["cool", "fire", "shield", "hit", "boost"] as const) p[key] = Math.max(0, p[key] - 1);
    const speed = [313, 368, 273][p.kind] ?? 300;
    const v = speed / Math.max(1, Math.hypot(i.x, i.y));
    p.vx = i.x * v;
    p.vy = i.y * v;
    p.x = clamp(p.x + p.vx * STEP, -845, 845);
    p.y = clamp(p.y + p.vy * STEP, -370, 370);
  });
  // Everyone who was alive at the start can still fire. Resolve damage together.
  const hits = new Map<Fighter, number>();
  const hit = (p: Fighter, owner: number, power: number) => {
    if (p.shield) return;
    hits.set(p, (hits.get(p) ?? 0) + power);
    const source = s.fighters.find((f) => f.seat === owner);
    if (source) source.damage += power;
  };
  const gusts: Fighter[] = [];
  living.forEach((p, k) => {
    const i = commands[k]!;
    const rival = target(s, p);
    if (!rival) return;
    const angle = Math.atan2(rival.y - p.y, rival.x - p.x);
    if ((i.a || i.pressedA) && !p.fire) {
      p.fire = p.seat < 0 ? 77 : p.boost ? 16 : 31;
      fire(s, p, angle, p.seat < 0 ? 7 : 11);
      emit({ type: "shot", x: p.x, y: p.y });
    }
    if (i.pressedB && !p.cool) {
      p.cool = 330;
      if (p.kind === 0) for (let j = 0; j < 12; j++) fire(s, p, angle + (TAU * j) / 12, 13);
      if (p.kind === 1) gusts.push(p);
      if (p.kind === 2) p.shield = 120;
      emit({ type: "ability", x: p.x, y: p.y, seat: p.seat });
    }
  });
  const pushes = new Map<Fighter, Spot>();
  for (const owl of gusts)
    for (const p of living) {
      if (p === owl || p.shield || (owl.seat < 0 && p.seat < 0) || dist(p, owl) > 250 ** 2) continue;
      hit(p, owl.seat, 22);
      const scale = 180 / Math.max(1, Math.sqrt(dist(p, owl)));
      const push = pushes.get(p) ?? { x: 0, y: 0 };
      push.x += (p.x - owl.x) * scale;
      push.y += (p.y - owl.y) * scale;
      pushes.set(p, push);
    }
  for (const [p, v] of pushes) {
    p.x = clamp(p.x + v.x, -845, 845);
    p.y = clamp(p.y + v.y, -370, 370);
  }
  s.shots = s.shots.filter((b) => {
    b.x += b.vx * STEP;
    b.y += b.vy * STEP;
    let victim: Fighter | undefined;
    for (const p of living) {
      if (p.seat === b.owner || (p.seat < 0 && b.owner < 0) || dist(p, b) > 44 ** 2) continue;
      if (!victim || dist(p, b) < dist(victim, b) || (dist(p, b) === dist(victim, b) && p.lot > victim.lot)) victim = p;
    }
    if (victim) {
      hit(victim, b.owner, b.power);
      return false;
    }
    return --b.life > 0 && Math.abs(b.x) < 890 && Math.abs(b.y) < 415;
  });
  const r = radius(s);
  if (s.ticks % 240 === 0 && s.items.length < 3) {
    const a = rand(s.rng) * TAU;
    s.items.push({ x: 490 * r * Math.cos(a), y: 235 * r * Math.sin(a), heart: rand(s.rng) < 0.5 });
  }
  s.items = s.items.filter((item) => {
    let best: Fighter | undefined;
    for (const p of living)
      if (
        dist(p, item) < 55 ** 2 &&
        (!best || dist(p, item) < dist(best, item) || (dist(p, item) === dist(best, item) && p.lot > best.lot))
      )
        best = p;
    if (!best) return true;
    if (item.heart) best.hp = Math.min(100, best.hp + 30);
    else best.boost = 270;
    emit({ type: "pickup", x: item.x, y: item.y, seat: best.seat });
    return false;
  });
  for (const p of living) {
    const mist = (p.x / 880) ** 2 + (p.y / 400) ** 2 > r * r;
    if (mist && s.ticks % 15 === 0) hit(p, p.seat - 100, 4);
    const loss = hits.get(p) ?? 0;
    if (!loss) continue;
    p.hp = Math.max(0, p.hp - loss);
    p.hit = 10;
    emit({ type: p.hp ? "hit" : "out", x: p.x, y: p.y, seat: p.seat, buzz: p.seat >= 0 ? [p.seat] : [] });
  }
  const alive = living.filter((p) => p.hp > 0);
  if (!s.ticks || alive.length < 2 || alive.every((p) => p.seat < 0)) {
    const winner = (alive.length ? alive : living).sort(
      (a, b) => b.hp - a.hp || b.damage - a.damage || b.lot - a.lot,
    )[0];
    s.winner = winner?.seat ?? -1;
    if (winner) winner.wins++;
    s.phase = "break";
    s.ticks = 150;
    emit({ type: "win", seat: s.winner });
  }
}
export function result(s: Readonly<State>) {
  if (s.phase !== "done") return null;
  return rank(
    s.fighters
      .filter((p) => p.seat >= 0)
      .map((p) => ({
        seat: p.seat,
        score: p.wins,
        tiebreak: p.damage * 1e5 + p.survival + p.lot,
        award: p.wins ? "champ" : p.damage ? "claw" : "heart",
      })),
  );
}
export function soloOutcome(s: Readonly<State>): Outcome | null {
  if (s.phase !== "done" || !s.fighters.some((p) => p.seat < 0)) return null;
  const n = s.fighters.find((p) => p.seat >= 0)!.wins;
  return n > s.rounds / 2
    ? { won: true, stars: n === s.rounds ? 3 : 2, id: "full" }
    : { won: false, stars: 0, id: "short" };
}
