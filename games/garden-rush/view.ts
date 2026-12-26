import { seatLook, shapePath, type View, type ViewContext } from "@gamerr/kit";
import { backdrop } from "@gamerr/kit/dom";
import { type Bed, neighbour, RIPE, ready, type State, task, visit } from "./sim.ts";
import { texts } from "./text/index.ts";

type C = CanvasRenderingContext2D;
const ink = "#243936",
  cream = "#fff7d9",
  gold = "#ffcb46",
  wood = "#885338";
function box(c: C, x: number, y: number, w: number, h: number, color: string, r = 14) {
  c.fillStyle = color;
  c.beginPath();
  // arcTo also works on older television browsers without Canvas.roundRect.
  r = Math.min(r, w / 2, h / 2);
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
  c.fill();
}
function oval(c: C, x: number, y: number, w: number, h: number, color: string, angle = 0) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, w, h, angle, 0, Math.PI * 2);
  c.fill();
}
function label(c: C, text: string, x: number, y: number, size: number, color = cream, max = 420) {
  c.font = `850 ${size}px "Archivo Variable", sans-serif`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillStyle = color;
  c.fillText(text, x, y, max);
}
function farm(c: C) {
  const sky = c.createLinearGradient(0, 0, 0, 800);
  sky.addColorStop(0, "#85d5de");
  sky.addColorStop(1, "#fff8d5");
  c.fillStyle = sky;
  c.fillRect(0, 0, 1920, 1080);
  oval(c, 1550, 235, 130, 130, "#ffe384");
  for (const x of [115, 730, 1070, 1780]) {
    oval(c, x, 224, 132, 34, cream);
    oval(c, x + 23, 204, 62, 54, cream);
    oval(c, x - 49, 207, 42, 38, cream);
  }
  for (let i = 0; i < 5; i++) oval(c, i * 480, 910, 634, 540 + (i % 2) * 76, i % 2 ? "#7eb75b" : "#98c663");
  box(c, 0, 685, 1920, 410, "#559849", 0);
  for (let i = -12; i < 16; i++) {
    c.save();
    c.translate(960 + i * 140, 680);
    c.rotate(-i * 0.048);
    box(c, -28, 0, 64, 600, "#4c9043");
    c.restore();
  }
  for (const x of [115, 1735]) {
    box(c, x - 64, 339, 128, 229, cream);
    box(c, x - 28, 461, 56, 107, wood);
    c.save();
    c.translate(x, 336);
    c.rotate(0.66);
    for (let j = 0; j < 4; j++) {
      c.rotate(Math.PI / 2);
      box(c, -8, -136, 16, 136, wood);
      box(c, -45, -136, 42, 92, "#dd5838", 5);
    }
    c.restore();
    oval(c, x, 336, 20, 20, gold);
  }
  for (let i = 0; i < 81; i++) {
    const x = (i * 839) % 1920,
      y = 680 + ((i * 109) % 405);
    oval(c, x - 7, y, 6, 14, "#85bf59", -0.55);
    oval(c, x + 7, y, 6, 14, "#85bf59", 0.55);
    if (i % 3 === 0) {
      oval(c, x, y - 13, 11, 11, cream);
      oval(c, x, y - 13, 5, 5, gold);
    }
  }
}
function crop(c: C, b: Bed) {
  const ripe = ready(b);
  if (b.crop) {
    c.save();
    c.translate(0, 91);
    const scale = 0.43 + (0.57 * b.growth) / RIPE;
    c.scale(scale, scale);
    for (const d of [-1, 0, 1]) oval(c, 17 * d, -35 + (d ? 9 : 0), 10, 25, d ? "#8ccc44" : "#45af56", d * 0.88);
    const color = b.crop === 2 ? gold : "#ff8531";
    if (b.crop === 2) oval(c, 0, 0, 35, 30, color);
    else {
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(-26, -6);
      c.quadraticCurveTo(0, -29, 26, -6);
      c.quadraticCurveTo(3, 78, -26, -6);
      c.fill();
    }
    oval(c, -10, -3, 5, 8, cream, 0.55);
    c.restore();
    if (!ripe) {
      box(c, -36, 139, 72, 9, "#452921", 4);
      if (b.growth) box(c, -36, 139, (72 * b.growth) / RIPE, 9, "#a2e658", 4);
      if (!b.water && !b.bug) {
        oval(c, 0, 30, 11, 14, "#7ce4ff");
        oval(c, -3, 26, 3, 4, cream);
      }
    } else label(c, b.crop === 2 ? "+8" : "+3", 0, 23, 26, gold);
  } else {
    oval(c, 0, 100, 30, 10, "#563425");
    oval(c, 0, 96, 10, 6, "#d4ad70", -0.42);
  }
  if (b.bug) {
    oval(c, 0, 74, 31, 32, ink);
    oval(c, 0, 83, 27, 25, "#fc5439");
    box(c, -2, 58, 4, 48, ink, 1);
    for (const d of [-1, 1]) {
      oval(c, 12 * d, 80, 5, 6, ink);
      oval(c, 8 * d, 51, 5, 6, cream);
    }
    label(c, "!", 0, 21, 30, cream);
  }
}
export function createView(ctx: ViewContext): View<State> {
  const scene = backdrop(farm),
    board = backdrop(() => {}),
    c = board.getContext("2d")!;
  ctx.root.append(scene, board);
  const t = texts.in(ctx.lang);
  const seats = ctx.seats.map((s) => ({ ...s, ...seatLook(s.id), path: new Path2D(shapePath(seatLook(s.id).shape)) }));
  function badge(id: number, x: number, y: number) {
    const s = seats.find((s) => s.id === id)!;
    c.save();
    c.translate(x - 20, y - 20);
    c.scale(1.67, 1.67);
    c.fillStyle = s.color;
    c.fill(s.path);
    c.strokeStyle = s.ink;
    c.lineWidth = 1.6;
    c.stroke(s.path);
    c.restore();
  }
  let previous = -1;
  return {
    render(s, _dt, _ahead, events) {
      for (const e of events) {
        if (e.type === "water") ctx.audio.noise({ from: 2800, to: 700, time: 0.14, gain: 0.05 });
        else
          ctx.audio.tone({
            freq: e.type === "bug" ? 105 : 330,
            to: e.type === "bug" ? 80 : e.type === "sell" ? 1350 : 540,
            time: 0.11,
            gain: 0.065,
            wave: "triangle",
          });
      }
      const frame = Math.floor(s.left / 4);
      if (frame === previous && !events.length) return;
      previous = frame;
      c.clearRect(0, 0, 1920, 1080);
      if (s.weather === 1) c.fillStyle = "#20529c33";
      else c.fillStyle = s.weather === 2 ? "#ff8b1938" : "#ffffff00";
      c.fillRect(0, 0, 1920, 1080);
      if (s.weather === 1)
        for (let i = 0; i < 110; i++)
          box(
            c,
            (i * 271) % 1920,
            (i * 151 - (ctx.reducedMotion ? 0 : s.left * 7) + 90000) % 1080,
            4,
            22,
            "#d5ffffaa",
            2,
          );
      box(c, 64, 42, 1792, 97, ink, 36);
      label(c, t.title, 335, 91, 48, cream, 476);
      label(c, [t.sun, t.rain, t.heat][s.weather]!, 834, 91, 38, s.weather === 1 ? "#81dcff" : gold);
      label(c, s.players.length === 1 ? `${t.goal} ${s.target}` : t.bonus, 1310, 91, 33, cream, 575);
      box(c, 1636, 54, 202, 73, gold, 28);
      label(c, `${Math.ceil(s.left / 60)} s`, 1737, 92, 44, ink);
      const n = s.players.length,
        cols = n <= 2 ? n : n <= 4 ? 2 : n <= 6 ? 3 : 4,
        rows = Math.ceil(n / cols);
      const scale = Math.min(1.93, 1824 / (cols * 456), 850 / (rows * 405));
      const best = Math.max(...s.players.map((p) => p.score));
      s.players.forEach((p, i) => {
        const seat = seats.find((x) => x.id === p.seat)!;
        const row = Math.floor(i / cols),
          count = Math.min(cols, n - row * cols);
        c.save();
        c.translate(960 + ((i % cols) - (count - 1) / 2) * 456 * scale, 564 + (row - (rows - 1) / 2) * 405 * scale);
        c.scale(scale, scale);
        c.translate(-216, -190);
        box(c, 0, 8, 432, 380, "#31502e", 28);
        box(c, 0, 0, 432, 380, cream, 28);
        box(c, 8, 8, 416, 58, ink, 22);
        badge(p.seat, 38, 37);
        label(c, seat.name, 164, 37, 30, cream, 198);
        box(c, 281, 13, 136, 48, best === p.score && best ? gold : "#c8dab5", 18);
        oval(c, 305, 37, 14, 14, "#cc8827");
        oval(c, 305, 35, 11, 11, "#ffe465");
        label(c, String(p.score), 364, 39, 32, ink, 82);
        for (let j = 0; j < 4; j++) {
          c.save();
          c.translate(63 + 102 * j, 84);
          const b = p.beds[j];
          box(c, -49, -8, 98, 174, p.slot === j ? gold : cream);
          box(c, -43, -2, 86, 162, b ? (b.water ? "#71442e" : "#a16440") : "#418962");
          if (b) crop(c, b);
          else {
            box(c, -34, 40, 68, 70, wood, 4);
            box(c, -27, 46, 54, 40, ink, 0);
            for (let j = 0; j < 5; j++) box(c, -38 + j * 15, 23, 16, 29, j % 2 ? cream : "#ff6748", 3);
            label(c, t.market, 0, 133, 22, cream, 80);
          }
          if (p.slot === j) label(c, "▲", 0, 177, 24, ink);
          c.restore();
        }
        label(c, `${t.basket} ${p.basket}`, 110, 285, 26, ink, 185);
        label(c, `${t.supply} ${p.seeds}`, 324, 285, 26, ink, 185);
        box(c, 10, 308, 201, 60, "#237856", 20);
        label(c, `A  ${t[task(p)]}`, 110, 339, 26, cream, 189);
        const q = neighbour(s, i),
          bed = visit(q, p.slot === 3);
        const action = p.cool
          ? `${Math.ceil(p.cool / 60)} s`
          : q === p
            ? t.seed
            : p.slot === 3
              ? t.pest
              : bed && !bed.bug && ready(bed)
                ? t.steal
                : t.help;
        box(c, 219, 308, 203, 60, p.cool || (q === p ? p.seeds : !bed) ? "#667266" : "#803f60", 20);
        label(c, `B  ${action}`, q === p ? 320 : 298, 339, 25, cream, 146);
        if (q !== p) badge(q.seat, 393, 338);
        c.restore();
      });
    },
    dispose() {
      scene.remove();
      board.remove();
    },
  };
}
