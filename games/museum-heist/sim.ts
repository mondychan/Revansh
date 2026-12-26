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
} from "@gamerr/kit";
export type Point = { x: number; y: number };
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export const exit = { x: -725, y: 0 };
export const sensors = [-100, 390];
export function create(setup: MatchSetup) {
  const rng = createRng(setup.seed);
  const players = shuffle(rng, setup.seats).map(({ id }) => ({
    seat: id,
    x: 0,
    y: 0,
    score: 0,
    wait: 0,
    escapes: 0,
    tags: 0,
  }));
  const solo = players.length === 1;
  const seconds =
    setup.length === "quick"
      ? solo
        ? 45
        : Math.max(14, Math.ceil(60 / players.length))
      : Math.max(25, Math.ceil(180 / Math.max(3, players.length)));
  const rounds = setup.length === "quick" ? players.length : players.length * Math.ceil(3 / players.length);
  const s = {
    rng,
    players,
    seconds,
    rounds,
    round: 0,
    thief: 0,
    left: 0,
    alarm: 0,
    slow: 0,
    cloak: 0,
    loot: 0,
    doors: [-250, 250].flatMap((x) => [-210, 210].map((y) => ({ x, y, open: 0, lock: 0 }))),
    traps: [] as (Point & { life: number })[],
    jewels: [-250, 0, 250].map((y) => ({ x: 650, y, taken: false })),
    drone: { x: 0, y: 0 },
    pause: 0,
    escaped: false,
    done: false,
  };
  start(s);
  return s;
}
export type State = ReturnType<typeof create>;
function start(s: State) {
  s.thief = s.players[s.round % s.players.length]!.seat;
  s.round++;
  s.left = s.seconds * 60;
  s.alarm = s.slow = s.cloak = s.loot = 0;
  s.traps = [];
  s.escaped = false;
  for (const d of s.doors) d.open = d.lock = 0;
  for (const j of s.jewels) j.taken = false;
  s.drone = { x: 120, y: randInt(s.rng, 2) ? 300 : -300 };
  s.players.forEach((p, i) => {
    const offset = (i - s.round + 1 + s.players.length) % s.players.length;
    p.wait = 0;
    if (!offset) Object.assign(p, exit);
    else {
      p.x = 350 + offset * 35;
      p.y = (offset - s.players.length / 2) * 94;
    }
  });
}
function finish(s: State, escaped: boolean, emit: Emit) {
  s.escaped = escaped;
  for (const p of s.players) {
    if (p.seat === s.thief && escaped) {
      p.escapes++;
      p.score += 4 + s.loot * 2;
    }
    if (p.seat !== s.thief && !escaped) p.score++;
  }
  s.pause = 120;
  s.done = s.round === s.rounds;
  emit({ type: escaped ? "escape" : "caught", buzz: s.players.map((p) => p.seat) });
}
export function lockable(s: Readonly<State>, p: Point) {
  return s.doors.find(
    (d) =>
      d.open && distance(p, d) < 95 && !s.players.some((o) => Math.abs(o.x - d.x) < 23 && Math.abs(o.y - d.y) < 70),
  );
}
export const atBeam = (p: Point) => sensors.some((x) => Math.abs(p.x - x) < 36);
function alarm(s: State, emit: Emit) {
  if (!s.alarm) emit({ type: "alarm", buzz: [s.thief] });
  s.alarm = 180;
}
export function step(s: State, inputs: readonly Input[], emit: Emit) {
  if (s.done) return;
  if (s.pause) {
    if (!--s.pause) start(s);
    return;
  }
  const thief = s.players.find((p) => p.seat === s.thief)!;
  s.alarm = Math.max(0, s.alarm - 1);
  s.cloak = Math.max(0, s.cloak - 1);
  s.slow = Math.max(0, s.slow - 1);
  for (const d of s.doors) if (d.lock) d.lock--;
  for (const d of s.doors) if (d.open > 0 && !s.players.some((p) => distance(p, d) < 70)) d.open--;
  for (const t of s.traps) t.life--;
  s.traps = s.traps.filter((t) => t.life > 0);
  for (const p of s.players) {
    const u = inputs[p.seat] ?? NO_INPUT;
    p.wait = Math.max(0, p.wait - 1);
    if (u.pressedB && !p.wait) {
      if (p === thief) {
        s.cloak = 120;
        s.alarm = 0;
        p.wait = 360;
        emit({ type: "cloak" });
      } else {
        const door = lockable(s, p);
        if (door) {
          door.open = 0;
          door.lock = 90;
          emit({ type: "lock" });
        } else if (atBeam(p)) alarm(s, emit);
        else {
          s.traps.push({ x: p.x, y: p.y, life: 420 });
          emit({ type: "trap" });
        }
        p.wait = 300;
      }
    }
    if (u.a || u.pressedA) {
      for (const d of s.doors)
        if (distance(p, d) < 82 && !d.lock && !d.open) {
          d.open = 138;
          emit({ type: "open" });
        }
      if (p === thief)
        for (const j of s.jewels)
          if (!j.taken && distance(j, p) < 66) {
            j.taken = true;
            s.loot++;
            p.wait = 0;
            emit({ type: "loot", buzz: [p.seat] });
            if (!s.cloak) alarm(s, emit);
          }
    }
  }
  const catchers = [];
  for (const p of s.players) {
    const u = inputs[p.seat] ?? NO_INPUT;
    const speed = (p === thief ? (s.slow ? 2 : 5.4) : s.alarm ? 4.1 : 3.1) / Math.max(1, Math.hypot(u.x, u.y));
    const x = clamp(p.x + u.x * speed, -790, 790),
      y = clamp(p.y - u.y * speed, -343, 343);
    const blocked = (x: number, y: number) =>
      s.doors.some(
        (d) => Math.abs(x - d.x) < 22 && Math.sign(d.y) === (y < 0 ? -1 : 1) && (!d.open || Math.abs(y - d.y) > 64),
      );
    if (!blocked(x, p.y)) p.x = x;
    if (!blocked(p.x, y)) p.y = y;
    if (p !== thief && (u.a || u.pressedA)) catchers.push(p);
  }
  if (!s.cloak) {
    if (sensors.some((x) => Math.abs(thief.x - x) < 12)) alarm(s, emit);
    for (const t of s.traps)
      if (distance(t, thief) < 58) {
        s.slow = 80;
        t.life = 0;
        alarm(s, emit);
      }
    s.traps = s.traps.filter((t) => t.life > 0);
  }
  const solo = s.players.length === 1;
  if (solo) {
    const goal = s.alarm ? thief : { x: 120, y: Math.sin(s.left * 0.018) * 320 };
    const k = (s.alarm ? 3.7 : 2.6) / Math.max(5, distance(s.drone, goal));
    s.drone.x += (goal.x - s.drone.x) * k;
    s.drone.y += (goal.y - s.drone.y) * k;
  }
  s.left--;
  // Crossing the exit with loot wins a simultaneous tag or timeout.
  if (s.loot && distance(exit, thief) < 75) {
    finish(s, true, emit);
    return;
  }
  if (!s.cloak) {
    const guard = catchers
      .filter(
        (p) =>
          distance(p, thief) < 54 &&
          !s.doors.some(
            (d) =>
              Math.sign(p.x - d.x) !== Math.sign(thief.x - d.x) &&
              (!d.open || Math.abs(thief.y - d.y) > 70) &&
              Math.sign(d.y) === (thief.y < 0 ? -1 : 1),
          ),
      )
      .sort((a, b) => distance(a, thief) - distance(b, thief))[0];
    if (guard || (solo && distance(s.drone, thief) < 51)) {
      if (guard) {
        guard.tags++;
        guard.score += 2;
      }
      finish(s, false, emit);
      return;
    }
  }
  if (!s.left) finish(s, false, emit);
}
export function soloOutcome(s: State): Outcome | null {
  if (!s.done || s.players.length !== 1) return null;
  const n = s.players[0]!.escapes;
  const won = n > s.rounds / 2;
  return { won, id: won ? "gone" : "caught", stars: won ? (n === s.rounds ? 3 : 2) : 0 };
}
export const result = (s: State) =>
  s.done
    ? rank(
        s.players.map((p, i) => ({
          seat: p.seat,
          score: p.score,
          tiebreak: p.escapes * 100 - i,
          award: p.escapes ? "ghost" : p.tags ? "watch" : "patrol",
        })),
      )
    : null;
