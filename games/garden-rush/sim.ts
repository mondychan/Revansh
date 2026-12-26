import {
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
export const RIPE = 300;
export interface Bed {
  crop: number;
  water: number;
  growth: number;
  bug: boolean;
}
const empty = (): Bed => ({ crop: 0, water: 0, growth: 0, bug: false });
export function create(setup: MatchSetup) {
  const rng = createRng(setup.seed);
  const lots = shuffle(rng, setup.seats);
  const quick = setup.length === "quick";
  const players = setup.seats.map(({ id }) => ({
    seat: id,
    lot: lots.findIndex((x) => x.id === id),
    beds: [empty(), empty(), empty()],
    slot: 0,
    repeat: 0,
    cool: 0,
    seeds: 0,
    basket: 0,
    score: 0,
    last: 0,
    help: 0,
    thefts: 0,
  }));
  const duration = quick ? 3600 : 10800;
  return { rng, players, duration, left: duration, target: quick ? 48 : 144, weather: 0 };
}
export type State = ReturnType<typeof create>;
export type Gardener = State["players"][number];
export const ready = (bed: Bed) => bed.growth >= RIPE;
export function task(p: Gardener) {
  const bed = p.beds[p.slot];
  if (!bed) return "sell";
  if (!bed.crop) return p.seeds ? "rare" : "plant";
  if (bed.bug) return "clear";
  return ready(bed) ? "pick" : "water";
}
export const neighbour = (s: Readonly<State>, i: number) => s.players[(i + 1) % s.players.length] as Gardener;
export function visit(q: Gardener, stall = false) {
  if (stall) return q.beds.find((b) => b.crop && !b.bug && !ready(b));
  return q.beds.find((b) => b.bug) ?? q.beds.find(ready) ?? q.beds.find((b) => b.crop && b.water < 120);
}
function pick(p: Gardener, bed: Bed) {
  p.basket += bed.crop === 2 ? 8 : 3;
  Object.assign(bed, empty());
}
function work(p: Gardener, left: number, emit: Emit) {
  const bed = p.beds[p.slot];
  const type = task(p);
  if (!bed) {
    if (!p.basket) return;
    p.score += p.basket + (p.basket >= 10 ? 2 : 0);
    p.basket = 0;
    p.last = left;
  } else if (!bed.crop) {
    bed.crop = p.seeds ? 2 : 1;
    if (p.seeds) p.seeds--;
  } else if (bed.bug) bed.bug = false;
  else if (ready(bed)) pick(p, bed);
  else bed.water = 360;
  emit({ type, seat: p.seat, buzz: [p.seat] });
}
function grow(bed: Bed, weather: number) {
  if (!bed.crop || ready(bed)) return;
  if (weather === 1) bed.water = 360;
  if (!bed.water || bed.bug) return;
  bed.growth++;
  bed.water = Math.max(0, bed.water - (weather === 2 ? 2 : 1));
}
export function step(s: State, inputs: readonly Input[], emit: Emit) {
  if (!s.left) return;
  for (const p of s.players) {
    const control = inputs[p.seat] ?? NO_INPUT;
    if (p.cool) p.cool--;
    if (Math.abs(control.x) < 0.45) p.repeat = 0;
    else if (!p.repeat) {
      p.slot = (p.slot + (control.x > 0 ? 1 : 3)) % 4;
      p.repeat = 16;
    } else p.repeat--;
    if (control.pressedA) work(p, s.left, emit);
  }
  // Owners act first. Only the previous neighbour can visit each garden.
  s.players.forEach((p, i) => {
    const control = inputs[p.seat];
    if (!control?.pressedB || control.pressedA || p.cool) return;
    const q = neighbour(s, i);
    const bed = visit(q, p.slot === 3);
    if (q === p) {
      if (p.seeds) return;
      p.seeds++;
    } else if (!bed) return;
    else if (p.slot === 3) bed.bug = true;
    else if (!bed.bug && ready(bed)) {
      pick(p, bed);
      p.thefts++;
    } else {
      bed.bug = false;
      bed.water = 360;
      p.seeds++;
      p.help++;
    }
    p.cool = 600;
    emit({ type: q === p ? "rare" : "visit", seat: p.seat, buzz: q === p ? [p.seat] : [p.seat, q.seat] });
  });
  s.left--;
  const elapsed = s.duration - s.left;
  if (s.left && elapsed % 720 === 0) s.weather = randInt(s.rng, 3);
  if (s.left && elapsed % 510 === 0) {
    const index = randInt(s.rng, 3);
    for (const p of s.players) {
      const bed = p.beds[index];
      if (bed?.crop) {
        bed.bug = true;
        emit({ type: "bug", seat: p.seat, buzz: [p.seat] });
      }
    }
  }
  for (const p of s.players) for (const bed of p.beds) grow(bed, s.weather);
}
export function soloOutcome(s: Readonly<State>): Outcome | null {
  if (s.left || s.players.length !== 1) return null;
  const score = s.players[0]?.score ?? 0;
  const won = score >= s.target;
  return {
    won,
    id: won ? "sold" : "short",
    stars: !won ? 0 : score >= s.target * 2 ? 3 : score >= s.target * 1.5 ? 2 : 1,
  };
}
export function result(s: Readonly<State>) {
  if (s.left) return null;
  return rank(
    s.players.map((p) => ({
      seat: p.seat,
      score: p.score,
      tiebreak: p.last * 10 + p.lot,
      award: p.help > p.thefts ? "friend" : p.thefts ? "fox" : "green",
    })),
  );
}
