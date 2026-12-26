import { mix, seatLook, TAU, type View, type ViewContext } from "@gamerr/kit";
import { arena, rounded } from "@gamerr/kit/arena";
import { affects, cell, type Kind, RULES, type State } from "./sim.ts";
import { texts } from "./text/index.ts";

const palette: Record<Kind, string> = {
  flood: "#57dafa",
  wind: "#c2a3ff",
  quake: "#ffe08f",
  meteor: "#ff6262",
  lava: "#ff973d",
};
const night = "#12152e";
const X = (x: number) => 141 + x * 182;
const Y = (y: number) => 168 + y * 141;
function icon(c: CanvasRenderingContext2D, k: Kind, x: number, y: number) {
  c.save();
  c.translate(x, y);
  c.strokeStyle = palette[k];
  c.lineWidth = 7;
  c.lineJoin = c.lineCap = "round";
  c.beginPath();
  switch (k) {
    case "flood":
      for (const dy of [-9, 9]) {
        c.moveTo(-25, dy);
        c.bezierCurveTo(-9, dy - 24, 9, dy + 24, 25, dy);
      }
      break;
    case "wind":
      for (let i = 0; i < 4; i++) {
        c.moveTo(-26 + i * 7, i * 12 - 18);
        c.lineTo(27 - i * 6, i * 12 - 18);
      }
      break;
    case "quake":
      c.moveTo(6, -26);
      c.lineTo(-10, 1);
      c.lineTo(10, -1);
      c.lineTo(-4, 26);
      break;
    case "lava":
      for (const dx of [-16, 0, 16]) {
        c.moveTo(dx, 19);
        c.bezierCurveTo(dx + 18, 5, dx - 16, -4, dx, -20);
      }
      break;
    case "meteor":
      c.arc(0, 0, 20, 0, TAU);
      for (let i = 0; i < 4; i++) {
        c.moveTo(13, 0);
        c.lineTo(29, 0);
        c.rotate(Math.PI / 2);
      }
      break;
  }
  c.stroke();
  c.restore();
}
export function createView(ctx: ViewContext): View<State> {
  const t = texts.in(ctx.lang);
  const { c, background: bg, clear, badge, label, disc, scores, dispose } = arena(ctx);
  let round = -1;
  function paint(s: Readonly<State>) {
    const sky = bg.createLinearGradient(0, 0, 0, 1080);
    sky.addColorStop(0, night);
    sky.addColorStop(0.6, "#463064");
    sky.addColorStop(1, "#302240");
    bg.fillStyle = sky;
    bg.fillRect(0, 0, 1920, 1080);
    for (let i = 0; i < 195; i++) {
      bg.fillStyle = i % 4 ? "#fff6" : "#faebbb";
      bg.fillRect(mix(i, 21) * 1920, 140 + mix(i, 87) * 760, 4, 4);
    }
    for (let i = 0; i < 45; i++) {
      const x = X(i % 9),
        y = Y(Math.floor(i / 9));
      const hazards = s.hazards.filter((h) => affects(s, h, i));
      const high = s.high[i];
      const first = hazards[0];
      for (const [dy, col] of [
        [15, "#171727"],
        [9, high ? "#498e82" : "#454360"],
        [0, first ? "#38223e" : high ? "#64bfaa" : "#8785b2"],
      ] as const) {
        bg.fillStyle = col;
        bg.beginPath();
        rounded(bg, x + 4, y + dy, 174, 128, 18);
        bg.fill();
      }
      bg.strokeStyle = first ? palette[first.kind] : "#ffffff55";
      bg.lineWidth = 5;
      bg.stroke();
      if (high) {
        bg.strokeStyle = "#e9fff0";
        bg.lineWidth = 5;
        bg.beginPath();
        bg.moveTo(x + 17, y + 27);
        bg.lineTo(x + 28, y + 15);
        bg.lineTo(x + 39, y + 27);
        bg.stroke();
      }
      if (first) {
        hazards.forEach((h, j) => {
          icon(bg, h.kind, x + 91 + (j + 0.5 - hazards.length / 2) * 68, y + 61);
        });
        bg.fillStyle = palette[first.kind];
        for (let k = 0; k < 8; k++) bg.fillRect(x + 22 + k * 18, y + 111, 11, 5);
      } else {
        bg.fillStyle = "#ffffff24";
        bg.fillRect(x + 30, y + 14, 105, 6);
      }
    }
  }
  return {
    render(s, _dt, ahead, events) {
      if (s.round !== round) {
        round = s.round;
        paint(s);
      }
      clear();
      const left = (RULES.period - s.tick) / 60;
      label(t.title, 64, 62, 54, "#ffdf95", 485, "left");
      s.hazards.forEach((h, i) => {
        const x = 970 + (i + 0.5 - s.hazards.length / 2) * 398;
        icon(c, h.kind, x - 145, 62);
        label(t[h.kind], x + 27, 62, 42, palette[h.kind], 290);
      });
      label(`${s.round} / ${s.rounds}`, 1570, 62, 37, "#c9b8ee", 184);
      label(left.toFixed(1), 1835, 62, 63, left < 1.1 ? "#ff7167" : "#ffdc7f", 159, "right");
      c.fillStyle = "#433258";
      c.fillRect(58, 118, 1804, 17);
      c.fillStyle = left < 1.1 ? "#ff5949" : "#ffd05e";
      c.fillRect(58, 118, 1804 * (1 - s.tick / RULES.period), 17);
      for (const p of s.players) {
        const x = X(p.x + p.vx * ahead),
          y = Y(p.y + p.vy * ahead);
        const height = Math.sin((Math.PI * p.jump) / RULES.jump);
        const py = y - 48 * height;
        const color = seatLook(p.seat).color;
        const danger = s.hazards.some((h) => affects(s, h, cell(p)));
        c.fillStyle = "#15152977";
        c.beginPath();
        c.ellipse(x, y + 24, 38 - 15 * height, 13, 0, 0, TAU);
        c.fill();
        if (p.held || danger) {
          c.strokeStyle = p.held ? "#8af9db" : "#ffbd77";
          c.lineWidth = 6;
          c.beginPath();
          c.arc(x, y, 46 + (ctx.reducedMotion ? 0 : 4 * Math.sin(s.tick / 5)), 0, TAU);
          c.stroke();
        }
        for (const sign of [-1, 1]) {
          const foot = ctx.reducedMotion ? 0 : Math.sin(s.tick / 5) * Math.hypot(p.vx, p.vy) * sign * 2;
          disc(x + 14 * sign, py + 23 + foot, 12, night);
          disc(x + 31 * sign, py + (p.held ? 15 : -6), 12, night);
          disc(x + 31 * sign, py + (p.held ? 15 : -6), 8, color);
        }
        disc(x, py - 4, 38, night);
        disc(x, py - 5, 32, p.hit ? "#ff7b5c" : "#fdf1dd");
        badge(p.seat, x, py - 6);
        if (p.hit) label("×", x, py - 58, 48, "#ff8368");
      }
      scores(s.players, (id) => {
        const p = s.players.find((r) => r.seat === id)!;
        return `✓ ${p.saved}  ×${p.streak}`;
      });
      for (const event of events) {
        if (event.type === "alarm") ctx.audio.tone({ freq: 550, to: 850, time: 0.19, gain: 0.09 });
        if (event.type === "impact") ctx.audio.noise({ from: 600, to: 70, time: 0.27, gain: 0.24 });
      }
    },
    dispose,
  };
}
