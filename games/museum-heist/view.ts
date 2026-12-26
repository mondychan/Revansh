import { seatLook, shapePath, TAU, type View, type ViewContext } from "@gamerr/kit";
import { backdrop } from "@gamerr/kit/dom";
import { exit, type State, sensors } from "./sim.ts";
import { texts } from "./text/index.ts";

type Brush = CanvasRenderingContext2D;
function disc(c: Brush, x: number, y: number, r: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
}
function gallery(c: Brush) {
  const bg = c.createLinearGradient(0, 0, 1920, 1080);
  bg.addColorStop(0, "#221830");
  bg.addColorStop(1, "#070f26");
  c.fillStyle = bg;
  c.fillRect(0, 0, 1920, 1080);
  c.translate(960, 513);
  c.fillStyle = "#aa8148";
  c.fillRect(-853, -403, 1706, 806);
  c.fillStyle = "#121c31";
  c.fillRect(-847, -397, 1694, 794);
  for (let i = -10; i < 10; i++)
    for (let j = -5; j < 5; j++) {
      const x = i * 82,
        y = j * 76;
      c.fillStyle = (i + j) % 2 ? "#293853" : "#324561";
      c.fillRect(x, y, 81, 75);
      c.fillStyle = "#abb5ba44";
      c.fillRect(x - 2, y - 2, 4, 4);
    }
  c.fillStyle = "#7b2c4f";
  c.fillRect(-820, -99, 1640, 198);
  for (const d of [-1, 1]) {
    c.fillStyle = "#daa958";
    c.fillRect(-820, d * 87, 1640, 3);
    c.fillRect(-820, d * 80, 1640, 1);
  }
  for (const x of [-690, -490, 0, 490, 690]) {
    for (const d of [-1, 1]) {
      c.save();
      c.translate(x, 392 * d);
      c.scale(1, -d);
      c.fillStyle = "#be9254";
      c.fillRect(-53, -8, 106, 17);
      const g = c.createLinearGradient(0, 0, 0, 135);
      g.addColorStop(0, "#fff2a654");
      g.addColorStop(1, "#fff2a600");
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(-44, 5);
      c.lineTo(44, 5);
      c.lineTo(113, 150);
      c.lineTo(-113, 150);
      c.fill();
      c.restore();
    }
  }
  for (const x of [-250, 250]) {
    for (const [y, h] of [
      [-380, 106],
      [-146, 292],
      [274, 106],
    ] as const) {
      c.fillStyle = "#11152b";
      c.fillRect(x - 26, y, 52, h);
      c.fillStyle = "#657084";
      c.fillRect(x - 16, y, 32, h);
      c.fillStyle = "#a5a9ae";
      c.fillRect(x - 16, y, 5, h);
      for (const z of [y, y + h - 14]) {
        c.fillStyle = "#e1ae63";
        c.fillRect(x - 26, z, 52, 14);
      }
    }
  }
  disc(c, exit.x, exit.y, 78, "#092b32");
  disc(c, exit.x, exit.y, 71, "#25c49a");
  disc(c, exit.x, exit.y, 64, "#0e4546");
}
function gem(c: Brush, x: number, y: number, k: number) {
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  for (const d of [-1, 1]) {
    c.save();
    c.scale(d, 1);
    c.fillStyle = d === 1 ? "#089b92" : "#65fff3";
    c.beginPath();
    c.moveTo(0, -29);
    c.lineTo(26, -29);
    c.lineTo(46, -6);
    c.lineTo(0, 35);
    c.fill();
    c.fillStyle = d === 1 ? "#43dddd" : "#ebfefb";
    c.beginPath();
    c.moveTo(0, -29);
    c.lineTo(21, -6);
    c.lineTo(0, 35);
    c.fill();
    c.restore();
  }
  c.fillStyle = "#edffff";
  c.fillRect(-44, -7, 88, 3);
  c.restore();
}
export function createView(ctx: ViewContext): View<State> {
  const t = texts.in(ctx.lang),
    floor = backdrop(gallery),
    canvas = backdrop(() => {}),
    c = canvas.getContext("2d")!;
  ctx.root.append(floor, canvas);
  const paths = new Map(ctx.seats.map((p) => [p.id, new Path2D(shapePath(seatLook(p.id).shape))]));
  function label(text: string, x: number, y: number, size: number, color = "#ffedc5", max = 760) {
    c.font = `800 ${size}px Archivo, sans-serif`;
    c.textAlign = "center";
    c.fillStyle = color;
    c.fillText(text, x, y, max);
  }
  let time = 0;
  function badge(seat: number, x: number, y: number, r: number) {
    const look = seatLook(seat);
    disc(c, x, y, r + 5, "#080b1c");
    disc(c, x, y, r, look.color);
    c.save();
    c.translate(x - r * 0.86, y - r * 0.86);
    c.scale(r / 14, r / 14);
    c.fillStyle = look.ink;
    c.fill(paths.get(seat)!);
    c.restore();
  }
  return {
    render(s, dt, _ahead, events) {
      for (const e of events)
        ctx.audio.tone({
          freq: e.type === "alarm" ? 820 : e.type === "loot" ? 1150 : 260,
          to: e.type === "caught" ? 72 : e.type === "open" ? 185 : 540,
          time: 0.19,
          gain: 0.14,
        });
      if (!ctx.reducedMotion) time += dt;
      c.clearRect(0, 0, 1920, 1080);
      const red = s.alarm ? "#ff5257" : "#f06a8c";
      c.save();
      c.translate(960, 513);
      label(t.exit, exit.x, exit.y + 10, 30, "#a6ffde", 110);
      for (const x of sensors) {
        c.fillStyle = "#ff345828";
        c.fillRect(x - 12, -380, 24, 760);
        c.fillStyle = red;
        c.fillRect(x - 2, -380, 4, 760);
        for (const d of [-1, 1]) {
          disc(c, x, d * 372, 15, "#300e32");
          disc(c, x, d * 372, 9, red);
        }
      }
      for (const door of s.doors) {
        const { x, y, open } = door;
        c.fillStyle = open ? "#33f5bc55" : door.lock ? "#d13d4f" : "#221632";
        c.fillRect(x - 14, y - 64, 28, 128);
        if (!open) {
          c.fillStyle = "#c78341";
          c.fillRect(x - 9, y - 64, 18, 128);
          disc(c, x, y, 27, "#593553");
          disc(c, x, y, 22, "#ffe2a1");
          label("A", x, y + 11, 31, "#351d32");
        } else {
          c.fillStyle = "#23eeaf";
          c.fillRect(x - 4, y - 64, 8, (128 * open) / 138);
        }
      }
      for (const j of s.jewels) {
        disc(c, j.x, j.y + 10, 58, "#142438");
        disc(c, j.x, j.y, 54, "#eab670");
        disc(c, j.x, j.y, 48, "#362346");
        if (!j.taken) gem(c, j.x, j.y - 7 + Math.sin(time * 4 + j.y) * 6, 1);
      }
      for (const trap of s.traps) {
        disc(c, trap.x, trap.y, 52, "#f2474866");
        c.strokeStyle = "#ff7879";
        c.lineWidth = 5;
        c.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (i * TAU) / 8;
          c.moveTo(trap.x + Math.cos(a) * 20, trap.y + Math.sin(a) * 20);
          c.lineTo(trap.x + Math.cos(a) * 48, trap.y + Math.sin(a) * 48);
        }
        c.stroke();
      }
      if (s.players.length === 1) {
        const { x, y } = s.drone;
        disc(c, x, y, 54, "#ff596d55");
        disc(c, x, y, 34, "#20263d");
        disc(c, x, y, 25, "#b8c2db");
        disc(c, x, y, 16, red);
        for (const d of [-1, 1])
          for (const h of [-1, 1]) {
            disc(c, x + 33 * d, y + 28 * h, 17, "#172337");
            disc(c, x + 33 * d, y + 28 * h, 11, "#8094ac");
          }
      }
      const thief = s.players.find((p) => p.seat === s.thief)!;
      function person(p: typeof thief) {
        const { x, y } = p;
        if (p === thief) {
          disc(c, x, y, 49, s.cloak ? "#54f4f4" : "#ffe68b");
          disc(c, x, y, 44, "#15142d");
          if (s.cloak) disc(c, x, y, 70, "#59ffec66");
          if (s.slow) disc(c, x, y, 62, "#ff224988");
        }
        badge(p.seat, x, y, 33);
        c.fillStyle = p === thief ? "#15142d" : "#13244b";
        c.fillRect(x - 26, y - 40, 52, 15);
        if (p === thief) {
          c.fillStyle = "#ffe68b";
          c.fillRect(x - 19, y - 53, 38, 18);
          if (s.loot) gem(c, x + 32, y - 34, 0.5);
        } else {
          disc(c, x, y - 37, 6, "#ffd690");
        }
        if (p.wait) {
          c.fillStyle = "#171626";
          c.fillRect(x - 33, y + 44, 66, 8);
          c.fillStyle = "#77ffe3";
          c.fillRect(x - 33, y + 44, 66 * (1 - p.wait / (p === thief ? 360 : 300)), 8);
        }
      }
      for (const p of s.players) if (p !== thief) person(p);
      person(thief);
      c.restore();
      badge(s.thief, 120, 56, 31);
      label(`${t.thief}  ·  ${ctx.seats.find((o) => o.id === s.thief)!.name}`, 375, 70, 37, "#ffe598", 395);
      label(`${t.round}  ${s.round} / ${s.rounds}`, 750, 70, 35);
      label(`${Math.ceil(s.left / 60)} s`, 1060, 77, 59, s.left < 300 ? red : "#fff4d6");
      label(s.alarm ? t.alarm : s.loot ? t.run : t.mission, 1510, 70, 42, s.alarm ? red : "#7df9d0", 568);
      label(t.tips, 960, 1047, 35);
      for (const [i, p] of s.players.entries()) {
        const x = 960 + (i - (s.players.length - 1) / 2) * 200;
        badge(p.seat, x - 43, 959, 25);
        label(String(p.score), x + 27, 972, 39);
      }
      if (s.pause) {
        c.fillStyle = "#120d2cef";
        c.fillRect(460, 436, 1000, 164);
        label(s.escaped ? t.gone : t.caught, 960, 542, 61, s.escaped ? "#89ffd9" : red, 925);
      }
    },
    dispose() {
      floor.remove();
      canvas.remove();
    },
  };
}
