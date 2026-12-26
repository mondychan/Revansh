import {
  createRng,
  type Emit,
  type Input,
  type MatchSetup,
  type Outcome,
  type Rng,
  rand,
  rank,
  shuffle,
} from "@gamerr/kit";

const raw = (rng: Rng) => ({ up: rand(rng) < 0.5, packed: false });
export function create(setup: MatchSetup) {
  const rng = createRng(setup.seed);
  const lots = shuffle(rng, setup.seats);
  const n = setup.seats.length;
  const total = setup.length === "quick" ? 30 : 90;
  const line = setup.seats.map(({ id }) => ({
    seat: id,
    lot: lots.findIndex((x) => x.id === id),
    part: raw(rng),
    up: true,
    broken: false,
    repairs: 0,
    sorted: 0,
    missed: false,
  }));
  const max = Math.ceil(n * total * 0.115);
  return {
    rng,
    line,
    beats: total,
    total,
    sent: 0,
    target: Math.floor(n * total * 0.41),
    max,
    fuses: max,
    left: 180,
    period: 180,
  };
}
export type State = ReturnType<typeof create>;
export type Station = State["line"][number];
export function step(s: State, inputs: readonly Input[], emit: Emit) {
  if (!s.beats || !s.fuses) return;
  for (const p of s.line) {
    const control = inputs[p.seat];
    if (control?.pressedB && p.broken) {
      p.broken = false;
      p.repairs++;
      emit({ type: "fix", seat: p.seat, buzz: [p.seat] });
    }
    if (control?.pressedA && !p.broken) {
      p.up = !p.up;
      emit({ type: "flip", seat: p.seat });
    }
  }
  if (--s.left > 0) return;
  // Resolve the entire belt before moving any parts, including the wrap back to station one.
  const outgoing = s.line.map((p) => {
    p.missed = p.broken || p.up !== p.part.up;
    if (p.missed) {
      s.fuses = Math.max(0, s.fuses - 1);
      emit({ type: "miss", seat: p.seat, buzz: [p.seat] });
    } else {
      p.sorted++;
      if (!p.part.packed) return { ...p.part, packed: true };
      s.sent++;
      emit({ type: "ship", seat: p.seat });
    }
    return raw(s.rng);
  });
  s.beats--;
  s.period = s.left = 135 - Math.floor((36 * (s.total - s.beats)) / s.total);
  s.line.forEach((p, i) => {
    p.part = outgoing[(i + s.line.length - 1) % s.line.length] as Station["part"];
    if (!p.broken && rand(s.rng) < 0.16) {
      p.broken = true;
      emit({ type: "jam", seat: p.seat, buzz: [p.seat] });
    }
  });
}
export function outcome(s: Readonly<State>): Outcome | null {
  if (s.beats && s.fuses) return null;
  const won = s.fuses > 0 && s.sent >= s.target;
  return {
    won,
    stars: !won ? 0 : s.fuses * 4 >= s.max * 3 ? 3 : s.fuses * 2 >= s.max ? 2 : 1,
    id: !s.fuses ? "blackout" : won ? "shipped" : "short",
  };
}
export function result(s: Readonly<State>) {
  if (s.beats && s.fuses) return null;
  return rank(
    s.line.map((p) => ({
      seat: p.seat,
      score: p.sorted,
      tiebreak: p.repairs * 10 + p.lot,
      award: p.repairs >= s.total / 6 ? "mechanic" : p.sorted === s.total ? "perfect" : "crew",
    })),
  );
}
