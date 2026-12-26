import { mix, seatLook, shapePath, TAU, type View, type ViewContext } from "@gamerr/kit";
import { backdrop } from "@gamerr/kit/dom";
import { type State, sites } from "./sim.ts";
import { texts } from "./text/index.ts";

type Brush = CanvasRenderingContext2D;
function oval(c: Brush, x: number, y: number, w: number, h: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, w, h, 0, 0, TAU);
  c.fill();
}
function pine(c: Brush, x: number, y: number, k: number) {
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  oval(c, 0, 10, 49, 14, "#102d3755");
  c.fillStyle = "#543932";
  c.fillRect(-10, -47, 20, 63);
  for (let i = 0; i < 3; i++) {
    const w = 48 - 9 * i,
      h = -i * 26;
    c.fillStyle = ["#154440", "#206454", "#389170"][i]!;
    c.beginPath();
    c.moveTo(-w, h);
    c.lineTo(0, h - 67);
    c.lineTo(w, h);
    c.closePath();
    c.fill();
    c.fillStyle = "#b6e89a44";
    c.beginPath();
    c.moveTo(-w, h);
    c.lineTo(0, h - 67);
    c.lineTo(-7, h - 14);
    c.fill();
  }
  c.restore();
}
function glade(c: Brush) {
  c.fillStyle = "#163e42";
  c.fillRect(0, 0, 1920, 1080);
  c.translate(960, 550);
  oval(c, 0, 0, 799, 510, "#356056");
  oval(c, 0, 0, 712, 482, "#659559");
  for (let i = 0; i < 1300; i++) {
    const x = (mix(i, 17) - 0.5) * 1550,
      y = (mix(i, 53) - 0.5) * 960;
    oval(c, x, y, 3 + mix(i) * 12, 3, i % 4 ? "#10251226" : "#ddea7b66");
  }
  for (let i = 0; i < 115; i++) {
    const a = (i / 115) * TAU;
    pine(c, Math.cos(a) * (740 + mix(i) * 220), Math.sin(a) * (480 + mix(i + 4) * 68), 1 + mix(i) * 1.1);
  }
  for (const o of sites) {
    c.strokeStyle = "#f1ca873b";
    c.lineWidth = 44;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(o.x, o.y);
    c.stroke();
    oval(c, o.x, o.y, 66, 47, "#283e3559");
    oval(c, o.x, o.y, 62, 43, "#f8da8e");
    if (o.wood) {
      pine(c, o.x - 12, o.y + 13, 0.84);
      pine(c, o.x + 19, o.y + 19, 0.62);
    } else {
      c.fillStyle = "#6a4330";
      c.fillRect(o.x - 38, o.y - 36, 76, 58);
      c.fillStyle = "#d3783f";
      c.fillRect(o.x - 32, o.y - 30, 64, 46);
      c.fillStyle = "#ffca7b";
      c.fillRect(o.x - 40, o.y - 42, 80, 10);
      c.fillStyle = "#fff6c1";
      c.fillRect(o.x - 6, o.y - 24, 12, 34);
      c.fillRect(o.x - 17, o.y - 13, 34, 12);
    }
  }
  oval(c, 0, 0, 116, 100, "#c4ab70");
  for (let i = 0; i < 10; i++)
    oval(c, Math.cos((i * TAU) / 10) * 66, Math.sin((i * TAU) / 10) * 48, 21, 16, i % 2 ? "#615457" : "#91877b");
}
export function createView(ctx: ViewContext): View<State> {
  const t = texts.in(ctx.lang);
  const ground = backdrop(glade),
    canvas = backdrop(() => {}),
    c = canvas.getContext("2d")!;
  ctx.root.append(ground, canvas);
  const paths = new Map(ctx.seats.map((p) => [p.id, new Path2D(shapePath(seatLook(p.id).shape))]));
  function label(text: string, x: number, y: number, size: number, color = "#fff4d6", max = 900) {
    c.font = `800 ${size}px Archivo, sans-serif`;
    c.textAlign = "center";
    c.fillStyle = color;
    c.fillText(text, x, y, max);
  }
  let time = 0;
  return {
    render(s, dt, _ahead, events) {
      if (!ctx.reducedMotion) time += dt;
      for (const e of events) {
        if (e.type === "bolt" || e.type === "crack") ctx.audio.noise({ from: 1400, to: 260, time: 0.12, gain: 0.05 });
        else
          ctx.audio.tone({
            freq: e.type === "hit" || e.type === "boss" ? 104 : 386,
            to: e.type === "flare" ? 880 : e.type === "build" ? 122 : 210,
            time: 0.21,
            gain: 0.12,
          });
      }
      c.clearRect(0, 0, 1920, 1080);
      c.save();
      c.translate(960, 550);
      if (s.night) {
        c.fillStyle = "#08123bc9";
        c.fillRect(-960, -550, 1920, 1080);
        const glow = c.createRadialGradient(0, 0, 16, 0, 0, 345);
        glow.addColorStop(0, "#ff933386");
        glow.addColorStop(1, "#e87d3400");
        c.fillStyle = glow;
        c.fillRect(-345, -345, 690, 690);
      }
      for (const w of s.walls) {
        c.save();
        c.translate(w.x, w.y);
        c.rotate(Math.atan2(w.y, w.x) + Math.PI / 2);
        c.strokeStyle = w.hp ? "#4d3021" : "#fff7b7";
        c.lineWidth = 4;
        c.setLineDash(w.hp ? [] : [10, 8]);
        c.strokeRect(-54, -11, 108, 22);
        if (w.hp) {
          c.fillStyle = w.hp > 3 ? "#ffbf6b" : "#c88a50";
          c.fillRect(-54, -11, 108, 22);
        }
        for (let i = 0; i < 6; i++) oval(c, -45 + i * 18, 0, 7, 7, i < w.hp ? "#63402d" : "#fff2bb7a");
        c.restore();
      }
      for (let i = 0; i < 3; i++) {
        const r = 46 - i * 12;
        oval(
          c,
          Math.sin(time * 7 + i) * 5,
          -32 + 12 * i,
          r,
          r + 22 + Math.sin(time * 13 + i) * 6,
          ["#fd5430", "#ffae28", "#ffef93"][i]!,
        );
      }
      for (let i = 0; i < 13; i++)
        oval(c, Math.sin(i * 76 + time * 3) * 38, -30 - ((i * 17 + time * 75) % 113), 3, 6, "#ffdd60");
      for (const f of s.foes) {
        c.save();
        c.translate(f.x, f.y);
        if (f.boss) c.scale(1.7, 1.7);
        oval(c, 0, 21, 33, 12, "#09122a66");
        if (f.boss)
          for (const d of [-1, 1]) {
            c.strokeStyle = "#ffb571";
            c.lineWidth = 6;
            c.beginPath();
            c.moveTo(10 * d, -17);
            c.lineTo(32 * d, -36);
            c.lineTo(31 * d, -59);
            c.moveTo(32 * d, -36);
            c.lineTo(50 * d, -50);
            c.stroke();
          }
        oval(c, 0, 0, 30, 30, f.boss ? "#9c244b" : "#7452be");
        oval(c, 0, 0, 26, 26, "#100e29");
        for (const d of [-1, 1]) oval(c, 10 * d, 0, 5, 8, "#ff7981");
        c.restore();
      }
      for (const p of s.crew) {
        const look = seatLook(p.seat);
        if (p.shot) {
          c.strokeStyle = "#fef3a2";
          c.lineWidth = 6;
          c.beginPath();
          c.moveTo(p.x, p.y);
          c.lineTo(p.tx, p.ty);
          c.stroke();
        }
        c.save();
        c.translate(p.x, p.y);
        oval(c, 0, 26, 33, 12, "#12213475");
        oval(c, 0, 0, 36, 36, "#182136");
        oval(c, 0, -3, 32, 32, look.color);
        c.save();
        c.scale(2, 2);
        c.translate(-12, -14);
        c.fillStyle = look.ink;
        c.fill(paths.get(p.seat)!);
        c.restore();
        if (!s.night) {
          for (let i = 0; i < 3; i++) {
            oval(c, -16 + i * 16, 40, 6, 6, p.wood > i ? "#ffe09b" : "#3e2c23");
            oval(c, -16 + i * 16, 55, 6, 6, p.flares > i ? "#80fffc" : "#23494e");
          }
        }
        c.restore();
      }
      if (s.flash) {
        c.fillStyle = `rgba(255,213,116,${s.flash / 50})`;
        c.fillRect(-960, -550, 1920, 1080);
      }
      c.restore();
      c.fillStyle = "#0e2330";
      c.fillRect(0, 0, 1920, 98);
      c.fillRect(0, 998, 1920, 82);
      label(`${s.night ? t.night : t.day}  ${s.round} / ${s.total}`, 240, 65, 41, "#fbd185");
      label(s.left <= 300 ? `!  ${Math.ceil(s.left / 60)}` : `${Math.ceil(s.left / 60)} s`, 960, 72, 61, "#fff4d6");
      label(`${t.fire}  ${s.fire} / ${s.maxFire}`, 1430, 63, 38);
      c.fillStyle = "#394554";
      c.fillRect(1620, 37, 240, 25);
      c.fillStyle = "#ff8744";
      c.fillRect(1620, 37, (240 * s.fire) / s.maxFire, 25);
      label(s.night ? t.nightTip : t.dayTip, 960, 1052, 37);
      const boss = s.foes.find((f) => f.boss);
      if (boss) {
        c.fillStyle = "#19102f";
        c.fillRect(40, 150, 300, 108);
        label(t.king, 190, 195, 34, "#ffa489", 264);
        c.fillStyle = "#ff5279";
        c.fillRect(65, 216, (250 * boss.hp) / s.bossHp, 19);
      }
    },
    dispose() {
      ground.remove();
      canvas.remove();
    },
  };
}
