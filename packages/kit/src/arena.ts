import { backdrop } from "./dom.ts";
import type { ViewContext } from "./game.ts";
import { seatLook, shapePoints } from "./players.ts";

/** Two layers for fixed-camera games. The board is rebuilt only between rounds. */
export function arena(ctx: ViewContext) {
  const board = backdrop(() => {}),
    front = backdrop(() => {});
  const scale = ctx.quality === "low" ? 2 / 3 : ctx.quality === "medium" ? 5 / 6 : 1;
  for (const layer of [board, front]) {
    layer.width = 1920 * scale;
    layer.height = 1080 * scale;
    layer.getContext("2d")!.scale(scale, scale);
    ctx.root.append(layer);
  }
  const c = front.getContext("2d")!;
  const seats = ctx.seats.map((s) => {
    const look = seatLook(s.id);
    const shape = new Path2D();
    for (const [x, y] of shapePoints(look.shape)) shape.lineTo(x * 19, -y * 19);
    shape.closePath();
    return { ...look, shape, name: s.name, id: s.id };
  });
  const byId = new Map(seats.map((s) => [s.id, s]));
  function label(
    text: string,
    x: number,
    y: number,
    size: number,
    color = "#fff5da",
    max = 900,
    align: CanvasTextAlign = "center",
  ) {
    c.fillStyle = color;
    c.font = `850 ${size}px "Archivo Variable",sans-serif`;
    c.textAlign = align;
    c.textBaseline = "middle";
    c.fillText(text, x, y, max);
  }
  function disc(x: number, y: number, r: number, color: string) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
  function badge(seat: number, x: number, y: number) {
    const look = byId.get(seat)!;
    c.save();
    c.translate(x, y);
    c.lineJoin = "round";
    c.lineWidth = 6;
    c.strokeStyle = "#152439";
    c.stroke(look.shape);
    c.fillStyle = look.color;
    c.fill(look.shape);
    c.restore();
  }
  function scores(players: readonly { seat: number; score: number }[], extra: (seat: number) => string) {
    const w = Math.min(300, 1780 / seats.length);
    const best = Math.max(...players.map((p) => p.score));
    seats.forEach((s, i) => {
      const p = players.find((p) => p.seat === s.id)!;
      const x = 960 + (i - seats.length / 2) * w;
      c.fillStyle = "#101e33";
      c.beginPath();
      rounded(c, x + 5, 909, w - 10, 111, 20);
      c.fill();
      c.fillStyle = s.color;
      c.fillRect(x + 25, 1010, w - 50, 7);
      badge(s.id, x + 37, 941);
      label(s.name, x + 66, 942, 29, "#fff5da", w - 88, "left");
      label(String(p.score), x + 27, 984, 36, best === p.score && best > 0 ? "#ffe381" : "#fff", 76, "left");
      label(extra(s.id), x + w - 24, 985, 25, "#9ee3d6", w - 116, "right");
    });
  }
  function clear() {
    c.clearRect(0, 0, 1920, 1080);
  }
  function dispose() {
    for (const layer of [board, front]) {
      layer.remove();
      layer.width = 0;
    }
  }
  return { c, background: board.getContext("2d")!, label, disc, badge, scores, clear, dispose };
}

/** Canvas roundRect is missing on older television browsers. */
export function rounded(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const radius = Math.min(w / 2, h / 2, r);
  c.moveTo(x + radius, y);
  c.arcTo(x + w, y, x + w, y + h, radius);
  c.arcTo(x + w, y + h, x, y + h, radius);
  c.arcTo(x, y + h, x, y, radius);
  c.arcTo(x, y, x + w, y, radius);
  c.closePath();
}
