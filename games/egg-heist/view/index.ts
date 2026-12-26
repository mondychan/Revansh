import { createRng, rand, seatLook, shapePoints, TAU, type View, type ViewContext } from "@gamerr/kit";
import { rounded } from "@gamerr/kit/arena";
import type { State } from "../sim.ts";
import { texts } from "../text/index.ts";

const ink = "#352539",
  cream = "#fff7d7";
type Pen = CanvasRenderingContext2D;
function oval(c: Pen, x: number, y: number, w: number, h: number, color: string, angle = 0, line = 0) {
  c.beginPath();
  c.ellipse(x, y, w, h, angle, 0, TAU);
  c.fillStyle = color;
  c.fill();
  if (line) {
    c.lineWidth = line;
    c.strokeStyle = ink;
    c.stroke();
  }
}
function label(c: Pen, text: string, x: number, y: number, size: number, color = cream, max = 420) {
  c.font = `900 ${size}px 'Archivo Variable',sans-serif`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillStyle = color;
  c.fillText(text, x, y, max);
}
function badge(c: Pen, id: number, x: number, y: number, r: number) {
  const look = seatLook(id);
  c.beginPath();
  for (const [a, b] of shapePoints(look.shape)) c.lineTo(x + a * r, y - b * r);
  c.closePath();
  c.strokeStyle = ink;
  c.lineJoin = "round";
  c.lineWidth = 7;
  c.stroke();
  c.fillStyle = look.color;
  c.fill();
}
function meadow() {
  const bg = document.createElement("canvas");
  bg.width = 1920;
  bg.height = 1080;
  const c = bg.getContext("2d")!;
  const rng = createRng(181);
  const sky = c.createLinearGradient(0, 0, 0, 1080);
  sky.addColorStop(0, "#fdb463");
  sky.addColorStop(1, "#d95d54");
  c.fillStyle = sky;
  c.fillRect(0, 0, 1920, 1080);
  for (let i = 0; i < 80; i++) oval(c, rand(rng) * 1920, 145 + rand(rng) * 75, 95, 48, i % 2 ? "#fa8b51" : "#ffe68b");
  c.beginPath();
  rounded(c, 32, 146, 1856, 905, 120);
  c.fillStyle = "#a44d3b";
  c.fill();
  c.beginPath();
  rounded(c, 32, 120, 1856, 905, 120);
  c.fillStyle = "#c7ed82";
  c.fill();
  c.lineWidth = 10;
  c.strokeStyle = "#fff6b0";
  c.stroke();
  c.beginPath();
  rounded(c, 54, 143, 1812, 861, 102);
  c.clip();
  const grass = c.createLinearGradient(0, 130, 0, 1030);
  grass.addColorStop(0, "#78d698");
  grass.addColorStop(1, "#37ae89");
  c.fillStyle = grass;
  c.fillRect(0, 120, 1920, 920);
  for (let i = 0; i < 410; i++) {
    const x = rand(rng) * 1920,
      y = 120 + rand(rng) * 900;
    for (const k of [-1, 0, 1])
      oval(c, x + k * 8, y, 3, 7 + rand(rng) * 7, i % 2 ? "#2d997b63" : "#b9ed8988", k * 0.52);
    if (i % 11 === 0) {
      for (let j = 0; j < 5; j++)
        oval(c, x + Math.cos((j * TAU) / 5) * 8, y + Math.sin((j * TAU) / 5) * 8, 6, 6, "#fff9ce");
      oval(c, x, y, 6, 6, "#ffaf31");
    }
  }
  return bg;
}
function egg(c: Pen, x: number, y: number, n: number) {
  const color = n === 5 ? "#ffd147" : n === 3 ? "#ff8fb8" : cream;
  c.save();
  c.translate(x, y);
  const scale = n === 5 ? 1.19 : n === 3 ? 1.06 : 0.93;
  c.scale(scale, scale);
  oval(c, 0, 20, 22, 8, "#17454555");
  oval(c, 0, 0, 23, 29, color, 0, 4);
  oval(c, -9, -15, 5, 8, "#ffffffac", 0.55);
  oval(c, 13, 12, 4, 4, "#be642755");
  label(c, String(n), 1, 4, 27, ink);
  c.restore();
}
function bird(c: Pen, x: number, y: number, seat: number, time: number, scale = 1) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  const color = scale < 1 ? "#ffde57" : seatLook(seat).color;
  const flap = Math.sin(time * 16);
  for (const k of [-1, 1]) {
    oval(c, k * 12, 24 + k * flap * 4, 11, 6, "#ffa530", 0, 3);
    oval(c, k * 27, flap * 7, 12, 20, color, k * 0.85, 4);
  }
  oval(c, 0, -1, 30, 30, color, 0, 5);
  oval(c, 0, 6, 23, 20, cream);
  for (const k of [-1, 1]) {
    oval(c, k * 10, -3, 4, 6, ink);
    oval(c, k * 10 - 1, -5, 1.5, 2, "#ffffff");
  }
  oval(c, 0, 7, 9, 5, "#ff9b27", 0, 2);
  for (const k of [-1, 0, 1]) oval(c, k * 8, -29, 6, 10, "#fb5952", k * 0.55, 2);
  c.restore();
}
export function createView(ctx: ViewContext): View<State> {
  const canvas = document.createElement("canvas");
  canvas.width = 1920;
  canvas.height = 1080;
  ctx.root.append(canvas);
  const c = canvas.getContext("2d")!;
  const bg = meadow();
  const t = texts.in(ctx.lang);
  const pops: { x: number; y: number; age: number; word: string }[] = [];
  const names = ctx.seats.map((p) => [p.id, p.name] as const);
  const name = new Map(names);
  let time = 0;
  return {
    render(s, dt, ahead, events) {
      if (!ctx.reducedMotion) time += dt;
      for (const e of events) {
        const pitch =
          (
            { bank: 790, guard: 425, dash: 260, crack: 135, steal: 285, grab: 530, hatch: 1050 } as Record<
              string,
              number
            >
          )[e.type] ?? 350;
        ctx.audio.tone({ freq: pitch, to: pitch * (e.type === "crack" ? 0.4 : 1.55), gain: 0.13, time: 0.11 });
        const word =
          e.type === "bank"
            ? `+${e.text}`
            : e.type === "hatch"
              ? t.hatch
              : e.type === "steal"
                ? "−1"
                : e.type === "crack"
                  ? "×"
                  : "";
        if (word) pops.push({ x: 960 + (e.x ?? 0), y: 575 - (e.y ?? 0) - (e.type === "hatch" ? 43 : 0), age: 0, word });
      }
      c.drawImage(bg, 0, 0);
      const left = Math.ceil(s.ticks / 60);
      c.fillStyle = ink;
      c.fillRect(0, 0, 1920, 100);
      label(
        c,
        `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`,
        100,
        51,
        51,
        left < 10 ? "#ff896c" : cream,
      );
      const gap = 1690 / s.players.length;
      if (s.players.length === 1) label(c, `${t.target}  ${s.goal}`, 1570, 53, 40, "#ffe376");
      const leader = Math.max(...s.players.map((p) => p.score));
      s.players.forEach((p, i) => {
        const x = 960 + p.home.x,
          y = 575 - p.home.y;
        const look = seatLook(p.seat);
        const hx = s.players.length === 1 ? 950 : 210 + gap * (i + 0.5);
        const width = Math.min(300, gap - 12);
        c.fillStyle = p.score === leader && leader > 0 ? "#865135" : "#514056";
        c.beginPath();
        rounded(c, hx - width / 2, 13, width, 74, 24);
        c.fill();
        badge(c, p.seat, hx - width / 2 + 29, 49, 19);
        label(c, name.get(p.seat) ?? "", hx - 5, 50, 27, cream, width - 118);
        label(c, String(p.score), hx + width / 2 - 34, 51, 35, "#ffe987", 56);
        oval(c, x, y + 12, 88, 68, "#23453960");
        oval(c, x, y, 85, 69, look.color, 0, 5);
        oval(c, x, y, 74, 57, "#e6a14e", 0, 4);
        oval(c, x, y, 55, 42, "#955034");
        for (let j = 0; j < 24; j++) {
          const a = (j * TAU) / 24;
          oval(c, x + 64 * Math.cos(a), y + 50 * Math.sin(a), 6, 17, j % 2 ? "#fcca65" : "#c07138", a + 0.6);
        }
        badge(c, p.seat, x, y, 29);
        if (p.safe) {
          c.beginPath();
          c.arc(x, y, 90, -Math.PI / 2, (TAU * p.safe) / (210 + 60 * p.helpers) - Math.PI / 2);
          c.strokeStyle = cream;
          c.lineWidth = 6;
          c.stroke();
        }
      });
      for (const e of s.eggs) egg(c, 960 + e.x, 575 - e.y + Math.sin(time * 3 + e.y) * 3, e.value);
      for (const p of s.players) {
        const x = 960 + p.x + p.vx * ahead,
          y = 575 - p.y - p.vy * ahead;
        if (p.load) {
          c.save();
          c.strokeStyle = seatLook(p.seat).color;
          c.lineWidth = 6;
          c.setLineDash([9, 17]);
          c.beginPath();
          c.moveTo(x, y);
          c.lineTo(960 + p.home.x, 575 - p.home.y);
          c.stroke();
          c.restore();
        }
        oval(c, x, y + 24, 36, 13, "#12353367");
        if (p.guard > 210) oval(c, x, y, 56, 55, "#fff6b866", 0, 3);
        for (let j = 0; j < p.helpers; j++) {
          const a = time * 2 + (TAU * j) / 3;
          bird(c, x + Math.cos(a) * 53, y + Math.sin(a) * 31, p.seat, time, 0.42);
        }
        bird(c, x, y, p.seat, p.vx || p.vy ? time : 0);
        if (p.load) {
          c.save();
          c.translate(x + 27, y - 24);
          c.scale(0.79, 0.79);
          egg(c, 0, 0, p.load);
          c.restore();
        }
        badge(c, p.seat, x, y - 60, 18);
      }
      for (let i = pops.length - 1; i >= 0; i--) {
        const pop = pops[i]!;
        pop.age += dt;
        if (pop.age > 0.83) {
          pops.splice(i, 1);
          continue;
        }
        const y = pop.y - 42 - (ctx.reducedMotion ? 0 : pop.age * 76);
        oval(c, pop.x, y, pop.word.length * 11 + 23, 25, ink);
        label(c, pop.word, pop.x, y, 32, "#fff994");
      }
    },
    dispose() {
      canvas.remove();
      pops.length = 0;
      bg.width = canvas.width = 0;
    },
  };
}
