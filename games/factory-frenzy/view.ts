import { seatLook, shapePath, type View, type ViewContext } from "@gamerr/kit";
import { backdrop } from "@gamerr/kit/dom";
import type { State } from "./sim.ts";
import { texts } from "./text/index.ts";

const ink = "#111c30",
  steel = "#405572",
  ivory = "#fff7de",
  orange = "#ff9c54",
  aqua = "#48e2d2",
  alarm = "#ff655e";
type C = CanvasRenderingContext2D;
function rect(c: C, x: number, y: number, w: number, h: number, color: string, r = 8) {
  c.beginPath();
  // arcTo also works on older television browsers without Canvas.roundRect.
  r = Math.min(r, w / 2, h / 2);
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
  c.fillStyle = color;
  c.fill();
}
function text(c: C, s: string, x: number, y: number, size: number, color = ivory, max = 370) {
  c.fillStyle = color;
  c.font = `850 ${size}px "Archivo Variable", sans-serif`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText(s, x, y, max);
}
function gear(c: C, x: number, y: number, r: number) {
  c.save();
  c.translate(x, y);
  for (let i = 0; i < 12; i++) {
    c.rotate(Math.PI / 6);
    rect(c, -r * 0.13, -r, r * 0.26, r * 0.32, "#2b405b");
  }
  rect(c, -r * 0.85, -r * 0.85, r * 1.7, r * 1.7, "#2b405b", r);
  rect(c, -r * 0.44, -r * 0.44, r * 0.88, r * 0.88, ink, r);
  c.restore();
}
function paint(c: C) {
  rect(c, 0, 0, 1920, 1080, ink, 0);
  for (let x = 0; x < 2000; x += 110) {
    rect(c, x, 0, 3, 1080, "#1d2b42", 0);
    rect(c, 0, x, 1920, 3, "#1d2b42", 0);
  }
  for (const x of [44, 1876]) {
    gear(c, x, 300, 152);
    gear(c, x, 550, 107);
    gear(c, x, 810, 164);
  }
  for (let x = 50; x < 1860; x += 68) {
    c.save();
    c.translate(x, 1030);
    c.rotate(0.52);
    rect(c, -16, -18, 32, 36, "#705136", 1);
    c.restore();
  }
}
function arrow(c: C, x: number, y: number, up: boolean, color: string) {
  c.save();
  c.translate(x, y);
  if (!up) c.rotate(Math.PI);
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(0, -38);
  c.lineTo(39, 2);
  c.lineTo(16, 2);
  c.lineTo(16, 37);
  c.lineTo(-16, 37);
  c.lineTo(-16, 2);
  c.lineTo(-39, 2);
  c.closePath();
  c.fill();
  c.restore();
}
export function createView(ctx: ViewContext): View<State> {
  const wall = backdrop(paint),
    board = backdrop(() => {}),
    c = board.getContext("2d")!;
  ctx.root.append(wall, board);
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
    c.lineWidth = 1.5;
    c.stroke(s.path);
    c.restore();
  }
  let previous = -1;
  return {
    render(s, _dt, _ahead, events) {
      for (const e of events) {
        if (e.type === "jam" || e.type === "miss") ctx.audio.noise({ from: 700, to: 145, time: 0.21, gain: 0.09 });
        else
          ctx.audio.tone({
            freq: e.type === "ship" ? 715 : 303,
            to: e.type === "fix" ? 840 : 490,
            time: 0.09,
            gain: 0.055,
            wave: "triangle",
          });
      }
      const frame = Math.floor(s.left / (ctx.reducedMotion ? 8 : 3));
      if (previous === frame && !events.length) return;
      previous = frame;
      c.clearRect(0, 0, 1920, 1080);
      rect(c, 66, 42, 1788, 109, "#253a54", 20);
      text(c, t.title, 328, 97, 51, ivory, 462);
      for (const [i, title, value, color] of [
        [0, t.quota, `${s.sent} / ${s.target}`, aqua],
        [1, t.fuses, `${s.fuses} / ${s.max}`, s.fuses * 3 < s.max ? alarm : orange],
        [2, t.time, String(s.beats), ivory],
      ] as const) {
        const x = 799 + i * 402;
        rect(c, x - 185, 53, 370, 86, ink, 14);
        text(c, title, x - 95, 98, 28, ivory, 157);
        text(c, value, x + 76, 99, 42, color, 190);
      }
      rect(c, 69, 166, 1782, 17, steel);
      rect(c, 69, 166, (1782 * s.left) / s.period, 17, s.left < 30 ? orange : aqua);
      const n = s.line.length,
        cols = n <= 2 ? n : n <= 4 ? 2 : n <= 6 ? 3 : 4,
        rows = Math.ceil(n / cols);
      const scale = Math.min(1.96, 1808 / (cols * 452), 804 / (rows * 392));
      s.line.forEach((p, i) => {
        const seat = seats.find((x) => x.id === p.seat)!;
        const row = Math.floor(i / cols),
          count = Math.min(cols, n - row * cols);
        const next = s.line[(i + 1) % n]!;
        const progress = 1 - s.left / s.period;
        const color = p.part.up ? aqua : orange;
        const good = p.up === p.part.up;
        const edge = p.broken || (p.missed && progress < 0.22) ? alarm : steel;
        c.save();
        c.translate(960 + ((i % cols) - (count - 1) / 2) * 452 * scale, 594 + (row - (rows - 1) / 2) * 392 * scale);
        c.scale(scale, scale);
        c.translate(-216, -184);
        rect(c, 0, 0, 432, 368, edge, 26);
        rect(c, 7, 7, 418, 354, "#233750", 22);
        rect(c, 16, 16, 400, 55, ink, 16);
        badge(p.seat, 48, 43);
        text(c, seat.name, 178, 44, 31, ivory, 208);
        text(c, `✓ ${p.sorted}`, 353, 44, 29, aqua, 108);
        for (const x of [29, 401]) {
          rect(c, x - 7, 87, 14, 14, "#7d92ac", 8);
          rect(c, x - 5, 93, 10, 2, ink, 0);
        }
        rect(c, -11, 187, 454, 76, ink, 0);
        for (let j = 0; j < 13; j++) {
          const x = 4 + j * 35;
          rect(c, x - 15, 200, 30, 51, steel, 12);
          rect(c, x - 9, 206, 6, 39, "#70879b", 3);
        }
        rect(c, 14, 189, 404, 9, "#93a9b9");
        rect(c, 14, 249, 404, 9, "#93a9b9");
        // The incoming piece slides toward the two-way gate. The badge marks its destination.
        const x = ctx.reducedMotion ? 113 : 84 + progress * 82;
        rect(c, x - 59, 100, 118, 123, color, 12);
        rect(c, x - 59, 216, 118, 10, "#17253a66", 4);
        if (p.part.packed) {
          rect(c, x - 12, 100, 24, 122, "#fff6bb", 1);
          rect(c, x - 54, 105, 108, 113, "#1b2a4033", 9);
        }
        arrow(c, x, 145, p.part.up, ink);
        text(c, p.part.packed ? t.packed : t.raw, x, 201, 23, ink, 110);
        rect(c, 238, 85, 138, 178, ink, 18);
        rect(c, 247, 94, 120, 160, p.broken ? "#9c343c" : "#334964", 14);
        if (p.broken) {
          text(c, "!", 307, 149, 100, ivory);
          text(c, "B", 307, 228, 37, ivory);
        } else {
          arrow(c, 307, 154, p.up, p.up ? aqua : orange);
          text(c, good ? "✓" : "A", 307, 229, 37, good ? aqua : ivory);
        }
        text(c, "›", 405, 222, 60, ivory, 34);
        rect(c, 16, 277, 400, 67, p.broken ? "#9c343c" : ink, 14);
        if (p.broken) text(c, t.jam, 216, 311, 31, ivory, 376);
        else {
          text(c, good ? t.ok : `A  ${t.warning}`, 113, 313, 28, good ? aqua : orange, 177);
          text(c, p.part.packed ? t.quota : t.next, 289, 313, 24, ivory, 115);
          if (p.part.packed) text(c, "↗", 380, 312, 36, aqua);
          else badge(next.seat, 380, 311);
        }
        c.restore();
      });
    },
    dispose() {
      wall.remove();
      board.remove();
    },
  };
}
