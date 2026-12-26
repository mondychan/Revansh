import { createRng, rand, seatLook, shapePoints, TAU, type View, type ViewContext } from "@gamerr/kit";
import { rounded } from "@gamerr/kit/arena";
import { radius, type State } from "../sim.ts";
import { texts } from "../text/index.ts";

const dark = "#18122f",
  light = "#fff3d4",
  mint = "#6affe8";
const skins = ["#ff724e", "#4dcadf", "#c580f5"];
type Pen = CanvasRenderingContext2D;
function disk(c: Pen, x: number, y: number, r: number, color: string, w = 1, h = 1, tilt = 0, edge = 0) {
  c.beginPath();
  c.ellipse(x, y, r * w, r * h, tilt, 0, TAU);
  c.fillStyle = color;
  c.fill();
  if (edge) {
    c.lineWidth = edge;
    c.strokeStyle = dark;
    c.stroke();
  }
}
function box(c: Pen, x: number, y: number, w: number, h: number, color: string, r = 14) {
  c.beginPath();
  rounded(c, x, y, w, h, r);
  c.fillStyle = color;
  c.fill();
}
function text(c: Pen, word: string, x: number, y: number, size: number, color = light, width = 760) {
  c.fillStyle = color;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.font = `900 ${size}px 'Archivo Variable',sans-serif`;
  c.fillText(word, x, y, width);
}
function poly(c: Pen, points: number[][], color: string, edge = 0) {
  c.beginPath();
  for (const p of points) c.lineTo(p[0]!, p[1]!);
  c.closePath();
  c.fillStyle = color;
  c.fill();
  if (edge) {
    c.lineWidth = edge;
    c.strokeStyle = dark;
    c.lineJoin = "round";
    c.stroke();
  }
}
function badge(c: Pen, seat: number, x: number, y: number, r: number) {
  const look = seatLook(seat);
  poly(
    c,
    shapePoints(look.shape).map(([dx, dy]) => [x + dx * r, y - dy * r]),
    look.color,
    5,
  );
}
function creature(c: Pen, x: number, y: number, k: number, color: string, scale: number, time: number) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  const owl = k === 1,
    crab = k === 2;
  const wave = Math.sin(time * 7);
  disk(c, 0, 24, 40, "#100e296a", 1, 0.32);
  c.translate(0, wave * 2);
  for (const d of [-1, 1]) {
    if (crab) {
      for (let l = 0; l < 3; l++) disk(c, 32 * d, 3 + l * 8, 13, color, 1, 0.36, d * (l * 0.4 - 0.27), 3);
      disk(c, d * 41, -16 + wave * 5, 15, color, 1, 1, 0, 4);
      poly(
        c,
        [
          [d * 41, -15 + wave * 5],
          [d * 34, -35 + wave * 5],
          [d * 46, -35 + wave * 5],
        ],
        dark,
      );
    } else {
      poly(
        c,
        [
          [d * 7, -20],
          [d * (owl ? 36 : 32), -49],
          [d * 31, 0],
        ],
        color,
        4,
      );
      poly(
        c,
        [
          [d * 13, -20],
          [d * 28, -37],
          [d * 25, -15],
        ],
        "#76394e",
      );
      if (owl) disk(c, d * 33, wave * 4, 24, color, 0.51, 1, d * (0.67 + wave * 0.3), 4);
      else disk(c, d * 13, 23, 9, dark, 1, 0.7);
    }
  }
  disk(c, 0, 0, 32, color, 1.08, crab ? 0.73 : 1, 0, 4);
  if (!owl && !crab)
    poly(
      c,
      [
        [-31, 1],
        [-13, 3],
        [0, 13],
        [13, 3],
        [31, 1],
        [0, 32],
      ],
      light,
    );
  for (const d of [-1, 1]) {
    disk(c, d * 13, -5, owl ? 17 : 11, light);
    disk(c, d * 11, -5, owl ? 8 : 6, dark, 1, 1.22);
    disk(c, d * 11 - 2, -8, 2, "#ffffff");
    disk(c, d * 20, 8, 4, "#e65b6c", 1, 0.58);
  }
  poly(
    c,
    [
      [-7, 6],
      [7, 6],
      [0, owl ? 18 : 13],
    ],
    owl ? "#ffbb41" : dark,
  );
  c.restore();
}
function backdrop() {
  const bg = document.createElement("canvas");
  bg.width = 1920;
  bg.height = 1080;
  const c = bg.getContext("2d")!,
    rng = createRng(569);
  const g = c.createRadialGradient(960, 550, 100, 960, 550, 1040);
  g.addColorStop(0, "#684497");
  g.addColorStop(1, "#1d153e");
  c.fillStyle = g;
  c.fillRect(0, 0, 1920, 1080);
  for (let i = 0; i < 220; i++) disk(c, 1920 * rand(rng), 1080 * rand(rng), 1 + rand(rng) * 3, "#ddd0ff96");
  for (let i = 0; i < 60; i++) {
    const a = (TAU * i) / 60;
    const x = 960 + 910 * Math.cos(a),
      y = 590 + 438 * Math.sin(a);
    c.save();
    c.translate(x, y);
    c.rotate(a + 1.57);
    poly(
      c,
      [
        [-20, 10],
        [-26, -29],
        [0, -75 * rand(rng) - 34],
        [27, -19],
        [21, 11],
      ],
      i % 2 ? "#9a6cdc" : "#5992ce",
      4,
    );
    poly(
      c,
      [
        [0, -46],
        [27, -19],
        [21, 11],
        [0, 0],
      ],
      "#442d73",
    );
    c.restore();
  }
  disk(c, 960, 600, 1, "#161133", 900, 424);
  disk(c, 960, 585, 1, "#a384ca", 894, 414);
  disk(c, 960, 585, 1, "#244a65", 880, 400);
  c.save();
  c.clip();
  c.lineWidth = 2;
  c.strokeStyle = "#4a839480";
  for (let i = -500; i < 2500; i += 82) {
    c.beginPath();
    c.moveTo(i, 180);
    c.lineTo(i + 465, 990);
    c.moveTo(i, 180);
    c.lineTo(i - 465, 990);
    c.stroke();
  }
  for (const k of [0.31, 0.65, 0.95]) {
    c.beginPath();
    c.ellipse(960, 585, 880 * k, 400 * k, 0, 0, TAU);
    c.stroke();
  }
  c.restore();
  return bg;
}
export function createView(ctx: ViewContext): View<State> {
  const canvas = document.createElement("canvas");
  canvas.width = 1920;
  canvas.height = 1080;
  ctx.root.append(canvas);
  const c = canvas.getContext("2d")!,
    bg = backdrop(),
    t = texts.in(ctx.lang);
  const names = new Map(ctx.seats.map((s) => [s.id, s.name]));
  const rings: { x: number; y: number; age: number; color: string }[] = [];
  let clock = 0;
  return {
    render(s, dt, ahead, events) {
      if (!ctx.reducedMotion) clock += dt;
      for (const e of events) {
        const freq =
          ({ shot: 260, ability: 530, pickup: 930, hit: 175, out: 105, win: 660, go: 790 } as Record<string, number>)[
            e.type
          ] ?? 310;
        ctx.audio.tone({
          freq,
          to: freq * (e.type === "shot" || e.type === "hit" ? 0.38 : 1.55),
          gain: e.type === "shot" ? 0.035 : 0.14,
          time: e.type === "win" ? 0.4 : 0.09,
        });
        if (e.x !== undefined && e.type !== "shot")
          rings.push({ x: 960 + e.x, y: 585 - (e.y ?? 0), age: 0, color: e.type === "ability" ? mint : "#ffc362" });
      }
      c.drawImage(bg, 0, 0);
      const left = Math.ceil(s.ticks / 60),
        r = radius(s);
      if (s.phase === "fight") {
        c.beginPath();
        c.ellipse(960, 585, 880, 400, 0, 0, TAU);
        c.ellipse(960, 585, 880 * r, 400 * r, 0, 0, TAU);
        c.fillStyle = "#a54abb9c";
        c.fill("evenodd");
        c.beginPath();
        c.ellipse(960, 585, 880 * r, 400 * r, 0, 0, TAU);
        c.strokeStyle = r < 1 ? "#ff9bbd" : mint;
        c.lineWidth = 6;
        c.stroke();
        if (r < 1) text(c, t.arena, 960, 1023, 32, "#ffbad5");
      }
      box(c, 15, 12, 1890, 100, dark, 30);
      text(c, `${t.round} ${s.round}/${s.rounds}`, 125, 42, 29, light, 192);
      text(c, String(left), 125, 81, 39, mint);
      const players = s.fighters.filter((p) => p.seat >= 0);
      const gap = 1640 / players.length;
      players.forEach((p, i) => {
        const x = 242 + gap * (i + 0.5),
          w = Math.min(gap - 12, 348);
        box(c, x - w / 2, 24, w, 74, p.hp ? "#43335c" : "#2d2545");
        badge(c, p.seat, x - w / 2 + 27, 51, 17);
        text(c, names.get(p.seat) ?? "", x - 4, 51, 26, p.hp ? light : "#877ca6", w - 105);
        text(c, String(p.wins), x + w / 2 - 26, 51, 32, "#ffcc6d");
        box(c, x - w / 2 + 14, 78, w - 28, 8, dark, 4);
        if (p.hp) box(c, x - w / 2 + 14, 78, ((w - 28) * p.hp) / 100, 8, seatLook(p.seat).color, 4);
      });
      if (s.phase === "pick") {
        box(c, 169, 170, 1582, 796, "#18132fff", 56);
        text(c, t.pick, 960, 259, 66);
        for (let j = 0; j < 3; j++) {
          const x = 480 + j * 480;
          box(c, x - 218, 330, 436, 531, "#392958", 32);
          disk(c, x, 505, 136, "#493c70");
          creature(c, x, 509, j, skins[j]!, 2.57, clock + j);
          text(c, t.names[j]!, x, 687, 43, skins[j]!, 410);
          text(c, t.moves[j]!, x, 755, 31);
          text(c, t.details[j]!, x, 805, 25, "#d1c6ed", 402);
          const chosen = players.filter((p) => p.kind === j);
          chosen.forEach((p, i) => {
            badge(c, p.seat, x + (i - (chosen.length - 1) / 2) * 45, 907, 19);
          });
        }
        return;
      }
      for (const i of s.items) {
        const x = 960 + i.x,
          y = 585 - i.y + Math.sin(clock * 4) * 4;
        disk(c, x, y, 32, i.heart ? "#ff618e" : "#ffcb42", 1, 1, 0, 5);
        if (i.heart) text(c, "♥", x, y + 1, 41);
        else
          poly(
            c,
            [
              [x + 5, y - 23],
              [x - 15, y + 2],
              [x - 2, y + 2],
              [x - 7, y + 24],
              [x + 15, y - 4],
              [x + 3, y - 4],
            ],
            dark,
          );
      }
      for (const b of s.shots) {
        const x = 960 + b.x + b.vx * ahead,
          y = 585 - b.y - b.vy * ahead;
        disk(c, x - b.vx * 0.02, y + b.vy * 0.02, 10, "#ffc85399", 2.3, 0.8, -Math.atan2(b.vy, b.vx));
        disk(c, x, y, 11, b.owner < 0 ? "#fa6291" : seatLook(b.owner).color, 1, 1, 0, 3);
        disk(c, x - 1, y - 2, 5, light);
      }
      for (const p of s.fighters) {
        if (!p.hp) continue;
        const x = 960 + p.x + p.vx * ahead,
          y = 585 - p.y - p.vy * ahead;
        const color = p.seat < 0 ? "#fa5d89" : seatLook(p.seat).color;
        if (p.shield || p.boost) {
          disk(c, x, y, 58, p.shield ? "#93fdff65" : "#ffc85452");
          c.lineWidth = 5;
          c.strokeStyle = p.shield ? mint : "#ffc951";
          c.stroke();
        }
        creature(c, x, y, p.kind, p.hit ? light : color, 1, clock + p.lot);
        box(c, x - 44, y - 69, 88, 16, dark, 6);
        box(c, x - 40, y - 65, (80 * p.hp) / 100, 8, p.hp > 30 ? mint : "#ff6789", 4);
        if (p.seat >= 0) badge(c, p.seat, x, y - 91, 18);
      }
      for (let i = rings.length - 1; i >= 0; i--) {
        const ring = rings[i]!;
        ring.age += dt;
        if (ring.age > 0.32) {
          rings.splice(i, 1);
          continue;
        }
        c.beginPath();
        c.arc(ring.x, ring.y, ctx.reducedMotion ? 45 : 24 + ring.age * 182, 0, TAU);
        c.strokeStyle = ring.color;
        c.lineWidth = 7 - ring.age * 20;
        c.stroke();
      }
      if (s.phase === "break" || s.phase === "done") {
        box(c, 510, 418, 900, 246, dark, 44);
        text(c, t.win, 960, 485, 42, mint);
        text(c, names.get(s.winner) ?? t.wild, 960, 582, 77, light, 812);
      } else if (s.ticks > 2940) text(c, t.ready, 960, 585, 78);
    },
    dispose() {
      canvas.remove();
      rings.length = 0;
      bg.width = canvas.width = 0;
    },
  };
}
