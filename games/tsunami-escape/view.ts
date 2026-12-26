import { mix, seatLook, TAU, type View, type ViewContext } from "@gamerr/kit";
import { arena, rounded } from "@gamerr/kit/arena";
import { RULES, type State, shore } from "./sim.ts";
import { texts } from "./text/index.ts";

const X = (x: number) => 60 + x * 60,
  Y = (y: number) => 148 + y * 60;
const ink = "#163249";
function beach(c: CanvasRenderingContext2D, s: Readonly<State>) {
  c.fillStyle = ink;
  c.fillRect(0, 0, 1920, 1080);
  const sea = c.createLinearGradient(0, 100, 0, 875);
  sea.addColorStop(0, "#10728b");
  sea.addColorStop(0.5, "#5bd5bc");
  sea.addColorStop(1, "#106886");
  c.fillStyle = sea;
  c.beginPath();
  rounded(c, 35, 122, 1850, 773, 45);
  c.fill();
  c.lineCap = "round";
  for (let i = 0; i < 140; i++) {
    const x = 52 + mix(i, 17) * 1780,
      y = 132 + mix(i, 21) * 750;
    c.fillStyle = "#befaea88";
    c.fillRect(x, y, 9 + mix(i) * 29, 3);
  }
  for (const [inset, color] of [
    [-12, "#cbfff1"],
    [0, "#deb66f"],
    [8, "#ffe2a0"],
  ] as const) {
    c.fillStyle = color;
    c.beginPath();
    rounded(c, 60 + inset, 151 + inset, 1780 - inset * 2, 710 - inset * 2, 92);
    c.fill();
  }
  for (let i = 0; i < 550; i++) {
    c.fillStyle = i % 3 ? "#d39b5766" : "#fff7c0";
    c.fillRect(103 + mix(i, 31) * 1690, 183 + mix(i, 47) * 636, mix(i, 11) * 10 + 3, 4);
  }
  for (const r of s.reefs) {
    const x = X(r.x);
    for (let y = 0.25; y < 12; y += 0.57) {
      if (Math.abs(y - r.gap) < 1.55) continue;
      const py = Y(y),
        size = 22 + mix(x, py) * 9;
      for (const [dy, col] of [
        [13, "#b68c64"],
        [5, "#493c54"],
        [-4, "#927282"],
        [-10, "#c79a88"],
      ] as const) {
        c.fillStyle = col;
        c.beginPath();
        c.ellipse(x, py + dy, size * (dy === -10 ? 0.68 : 1), size * 0.83, 0.2, 0, TAU);
        c.fill();
      }
    }
    for (const sign of [-1, 1]) {
      c.strokeStyle = "#f05638";
      c.lineWidth = 7;
      c.beginPath();
      c.moveTo(x - 15, Y(r.gap) + sign * 59);
      c.lineTo(x, Y(r.gap) + sign * 43);
      c.lineTo(x + 15, Y(r.gap) + sign * 59);
      c.stroke();
    }
  }
  const y = Y(s.summit);
  for (const [dy, col] of [
    [21, "#92664c"],
    [10, "#3d7158"],
    [0, "#63ad59"],
    [-9, "#a4db70"],
  ] as const) {
    c.fillStyle = col;
    c.beginPath();
    rounded(c, X(27), y - 109 + dy, 169, 218, 58);
    c.fill();
  }
  c.fillStyle = "#fff";
  c.fillRect(1755, y - 85, 9, 119);
  c.fillStyle = "#ff542d";
  c.beginPath();
  c.moveTo(1764, y - 87);
  c.lineTo(1826, y - 64);
  c.lineTo(1764, y - 38);
  c.fill();
}
export function createView(ctx: ViewContext): View<State> {
  const { c, background, label, disc, badge, scores, clear, dispose } = arena(ctx);
  const t = texts.in(ctx.lang);
  let round = -1;
  return {
    render(s, _dt, ahead, events) {
      if (s.round !== round) {
        round = s.round;
        beach(background, s);
      }
      clear();
      const time = ctx.reducedMotion ? 0 : s.tick / 60;
      label(t.title, 64, 65, 57, "#ffdf89", 600, "left");
      label(`${t.round}   ${s.round} / ${s.rounds}`, 960, 65, 43);
      label(`${t.target}   →`, 1845, 65, 38, "#7bf4cc", 520, "right");
      for (const [i, g] of s.pearls.entries()) {
        if (s.players.every((p) => g.taken & (1 << p.seat))) continue;
        const x = X(g.x),
          y = Y(g.y) + Math.sin(time * 4 + i) * 4;
        disc(x, y + 5, 23, "#b57c52");
        disc(x, y, 23, "#693077");
        disc(x, y, 18, "#de7df7");
        disc(x - 3, y - 3, 13, "#fbc9ff");
        disc(x - 7, y - 7, 6, "white");
      }
      const wave = X(shore(s));
      c.save();
      c.beginPath();
      rounded(c, 35, 122, 1850, 773, 45);
      c.clip();
      for (let i = 0; i < 4; i++) {
        c.fillStyle = ["#ffffff", "#86f2e3", "#16b4cd", "#116494"][i]!;
        c.beginPath();
        c.moveTo(0, 120);
        for (let j = 120; j < 930; j += 8)
          c.lineTo(wave - i * 16 + Math.sin(j / 29 + time * 5 + i) * 9 + Math.cos(j / 11 + time * 4) * 4, j);
        c.lineTo(0, 930);
        c.fill();
      }
      for (let i = 0; i < 55; i++) {
        const x = wave - 10 - mix(i, 4) * 90;
        disc(x, 130 + mix(i, 2) * 760 + Math.sin(time * 3 + i) * 8, 3 + mix(i) * 10, "#d6fffcaa");
      }
      c.restore();
      let dock = 0;
      for (const p of s.players) {
        if (p.lost) continue;
        if (p.finish) {
          badge(p.seat, X(27) + 35 + (dock % 3) * 49, Y(s.summit) + Math.floor(dock / 3) * 49 - 42);
          dock++;
          continue;
        }
        const x = X(p.x + p.vx * ahead),
          y = Y(p.y + p.vy * ahead);
        const jump = Math.sin((Math.PI * p.jump) / RULES.jump);
        const py = y - jump * 47;
        const color = seatLook(p.seat).color;
        if (p.boost) {
          c.strokeStyle = "#fff";
          c.lineWidth = 6;
          c.beginPath();
          c.arc(x, y, 45, 0, TAU);
          c.stroke();
        }
        c.fillStyle = "#5c362f66";
        c.beginPath();
        c.ellipse(x, y + 22, 34 - 12 * jump, 12, 0, 0, TAU);
        c.fill();
        const stride = Math.abs(p.vx) + Math.abs(p.vy) > 0.1 ? Math.sin(time * 19) * 9 : 0;
        for (const sign of [-1, 1]) {
          disc(x + sign * (13 + stride), py + 20, 10, ink);
          disc(x + sign * 25, py + sign * stride, 10, color);
        }
        disc(x, py, 32, ink);
        disc(x, py - 2, 27, "#fff9dd");
        badge(p.seat, x, py - 2);
        if (p.bag) {
          disc(x + 25, py - 30, 20, ink);
          label(String(p.bag), x + 25, py - 30, 25, "#fff");
        }
      }
      scores(s.players, (id) => {
        const p = s.players.find((r) => r.seat === id)!;
        return p.finish ? "✓" : p.lost ? "×" : `◆ ${p.bag}  ${p.wait ? Math.ceil(p.wait / 60) : "↗"}`;
      });
      for (const e of events)
        if (e.type === "splash") ctx.audio.noise({ from: 3100, to: 260, time: 0.38, gain: 0.16 });
        else
          ctx.audio.tone({
            freq: e.type === "gem" ? 970 : 420,
            to: e.type === "safe" ? 1250 : 660,
            time: 0.16,
            gain: 0.1,
          });
    },
    dispose,
  };
}
