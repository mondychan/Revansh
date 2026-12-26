import {
  clamp,
  createRng,
  type Emit,
  type Input,
  type MatchSetup,
  NO_INPUT,
  type Outcome,
  randInt,
  rank,
  shuffle,
  TAU,
} from "@gamerr/kit";

type Point = { x: number; y: number };
const radial = (a: number, r: number) => ({ x: Math.cos(a) * r, y: Math.sin(a) * r });
export const sites = Array.from({ length: 8 }, (_, i) => ({ ...radial((i * TAU) / 8, 337), wood: i % 2 === 0 }));
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export const center = { x: 0, y: 0 };
type Foe = Point & { lane: number; hp: number; boss: boolean; speed: number };
export function create(setup: MatchSetup) {
  const rng = createRng(setup.seed);
  const crew = shuffle(rng, setup.seats).map(({ id }, i) => ({
    ...radial((i * TAU) / setup.seats.length, 104),
    seat: id,
    wait: 0,
    wood: 0,
    flares: 0,
    hits: 0,
    built: 0,
    shot: 0,
    tx: 0,
    ty: 0,
  }));
  const walls = sites.map((_, i) => ({ ...radial((i * TAU) / 8, 193), hp: 0 }));
  const maxFire = 6 + crew.length * 2;
  return {
    crew,
    walls,
    rng,
    maxFire,
    fire: maxFire,
    night: false,
    left: 15 * 60,
    round: 1,
    total: setup.length === "quick" ? 1 : 4,
    foes: [] as Foe[],
    done: false,
    win: false,
    flash: 0,
    bossHp: 0,
  };
}
export type State = ReturnType<typeof create>;
type Scout = State["crew"][number];

export function nearest<T extends Point>(p: Point, items: T[]) {
  let best: T | undefined;
  let d = Infinity;
  for (const item of items) {
    const gap = distance(p, item);
    if (gap < d) {
      best = item;
      d = gap;
    }
  }
  return best;
}
function wave(s: State, elapsed: number, emit: Emit) {
  const boss = elapsed === 18 * 60 && s.round === s.total;
  if (!boss && elapsed % 360 !== 0) return;
  const n = s.crew.length;
  const count = boss ? 1 : 2 + n + randInt(s.rng, n + 2);
  for (let i = 0; i < count; i++) {
    const lane = randInt(s.rng, 8);
    const hp = boss ? 10 + n * 6 : 2 + Math.floor((s.round - 1) / 2);
    if (boss) s.bossHp = hp;
    s.foes.push({
      ...radial((lane * TAU) / 8, 390 + randInt(s.rng, 32)),
      lane,
      hp,
      boss,
      speed: boss ? 0.76 : 1.35 + 0.12 * randInt(s.rng, 7),
    });
  }
  emit({ type: boss ? "boss" : "wave" });
}
export function step(s: State, inputs: readonly Input[], emit: Emit) {
  if (s.done) return;
  if (s.night) wave(s, 1800 - s.left, emit);
  s.flash = Math.max(0, s.flash - 1);
  const builders = new Map<State["walls"][number], Scout[]>();
  for (const p of s.crew) {
    const u = inputs[p.seat] ?? NO_INPUT;
    const speed = 4.8 / Math.max(1, Math.hypot(u.x, u.y));
    p.x = clamp(p.x + u.x * speed, -604, 604);
    p.y = clamp(p.y - u.y * speed, -383, 383);
    p.wait = Math.max(0, p.wait - 1);
    p.shot = Math.max(0, p.shot - 1);
    if (!s.night) {
      const site = nearest(p, sites);
      if (site && distance(p, site) < 73 && (u.a || u.pressedA) && !p.wait) {
        const key = site.wood ? "wood" : "flares";
        if (p[key] < 3) {
          p[key]++;
          p.wait = 36;
          emit({ type: key, seat: p.seat, buzz: [p.seat] });
        }
      }
      const wall = nearest(p, s.walls);
      if (wall && distance(p, wall) < 83 && p.wood && (u.b || u.pressedB) && wall.hp < 6) {
        const group = builders.get(wall) ?? [];
        group.push(p);
        builders.set(wall, group);
      }
    } else {
      if (u.pressedB && p.flares) {
        p.flares--;
        s.flash = 14;
        for (const f of s.foes)
          if (distance(p, f) < 238) {
            f.hp -= 3;
            p.hits++;
          }
        emit({ type: "flare", seat: p.seat, x: p.x, y: p.y, buzz: [p.seat] });
      }
      if ((u.a || u.pressedA) && !p.wait) {
        const f = nearest(p, s.foes);
        if (f && distance(p, f) < 245) {
          f.hp--;
          p.hits++;
          p.wait = 30;
          p.shot = 7;
          p.tx = f.x;
          p.ty = f.y;
          emit({ type: "bolt", seat: p.seat });
        }
      }
    }
  }
  for (const [wall, group] of builders) {
    // Seeded starting order breaks exact ties.
    group.sort((a, b) => distance(wall, a) - distance(wall, b));
    for (const p of group) {
      if (wall.hp >= 6) break;
      p.wood--;
      wall.hp = Math.min(6, wall.hp + 3);
      p.built++;
      emit({ type: "build", seat: p.seat, buzz: [p.seat] });
    }
  }
  if (s.night) {
    for (const f of s.foes) {
      if (f.hp <= 0) continue;
      const wall = s.walls[f.lane]!;
      const d = distance(f, center);
      if (wall.hp && d >= 180 && d <= 207) {
        wall.hp--;
        f.hp--;
        f.x *= 1.24;
        f.y *= 1.24;
        emit({ type: "crack" });
        continue;
      }
      if (d <= 60) {
        s.fire = Math.max(0, s.fire - (f.boss ? 4 : 1));
        if (f.boss) {
          f.x *= 3;
          f.y *= 3;
        } else f.hp = 0;
        emit({ type: "hit", buzz: s.crew.map((p) => p.seat) });
        continue;
      }
      f.x -= (f.speed * f.x) / d;
      f.y -= (f.speed * f.y) / d;
    }
    s.foes = s.foes.filter((f) => f.hp > 0);
  }
  s.left--;
  if (!s.fire) {
    s.done = true;
    return;
  }
  if (s.left > 0) return;
  if (!s.night) {
    s.night = true;
    s.left = 1800;
    for (const p of s.crew) p.wait = 0;
    emit({ type: "night" });
  } else if (s.round === s.total) {
    s.done = true;
    s.win = !s.foes.some((f) => f.boss);
  } else {
    s.night = false;
    s.left = 900;
    s.round++;
    s.foes = [];
    s.fire = Math.min(s.maxFire, s.fire + 3);
    emit({ type: "dawn" });
  }
}
export function outcome(s: State): Outcome | null {
  if (!s.done) return null;
  return {
    id: s.win ? "saved" : "lost",
    won: s.win,
    stars: !s.win ? 0 : s.fire >= s.maxFire * 0.75 ? 3 : s.fire >= s.maxFire * 0.4 ? 2 : 1,
  };
}
export function result(s: State) {
  return !s.done
    ? null
    : rank(
        s.crew.map((p, i) => ({
          seat: p.seat,
          score: p.hits + p.built * 3,
          tiebreak: -i,
          award: p.built >= 3 ? "builder" : p.hits ? "hunter" : "friend",
        })),
      );
}
