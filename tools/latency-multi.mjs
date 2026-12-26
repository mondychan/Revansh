import { once } from "node:events";
import { setTimeout as wait } from "node:timers/promises";
import { WebSocket } from "ws";

const endpoint = new URL("/ws", process.argv[2] ?? "http://localhost:5173").href.replace(/^http/, "ws");
const sockets = [];
async function connect() {
  const ws = new WebSocket(endpoint);
  sockets.push(ws);
  await once(ws, "open");
  return ws;
}
function send(ws, msg) {
  ws.send(JSON.stringify(msg));
}
function until(ws, select) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Timed out waiting for server")), 15000);
    function receive(raw) {
      const msg = JSON.parse(raw);
      if (msg.t === "error") throw new Error(msg.error);
      const value = select(msg);
      if (value) {
        clearTimeout(timer);
        ws.off("message", receive);
        resolve(value);
      }
    }
    ws.on("message", receive);
  });
}
try {
  const a = await connect();
  send(a, { t: "screen" });
  const { pin, code } = await until(a, (m) => m.data?.info);
  const b = await connect();
  send(b, { t: "screen", pin });
  await until(b, (m) => m.data?.info);
  const phone = await connect();
  send(phone, { t: "join", code, name: "Latency" });
  await until(phone, (m) => m.d?.s?.host);
  const menu = (action) => send(phone, { t: "up", d: { k: "m", m: { do: action } } });
  const other = await connect();
  send(other, { t: "join", code, name: "Second" });
  await until(other, (m) => m.d?.s?.on === "lobby");
  send(phone, { t: "up", d: { k: "m", m: { do: "bots", on: false } } });
  menu("start");
  await until(other, (m) => m.d?.s?.on === "how");
  menu("ready");
  send(other, { t: "up", d: { k: "m", m: { do: "ready" } } });
  await until(a, (m) => m.data?.changes?.phase?.[0] === "open");
  const samples = [];
  // Alternate a short steering pulse and neutral. Detect the first change in
  // acceleration on both sockets. Launches would introduce cooldown and respawn delays.
  const velocities = [0, 0];
  const displays = [a, b];
  for (const [index, ws] of displays.entries()) {
    ws.on("message", (raw) => {
      const vx = JSON.parse(raw).data?.changes?.players?.[0]?.vx;
      if (typeof vx === "number") velocities[index] = vx;
    });
  }
  for (let i = 0; i < 16; i++) {
    const sign = i % 4 < 2 ? 1 : -1;
    const active = i % 2 === 0;
    const readings = displays.map((ws, index) => {
      let previous = velocities[index];
      return until(ws, (m) => {
        const vx = m.data?.changes?.players?.[0]?.vx;
        if (typeof vx !== "number") return false;
        const response = (vx - previous) * sign * (active ? 1 : -1) > (active ? 0.2 : 0.01);
        previous = vx;
        return response && performance.now();
      });
    });
    const before = performance.now();
    send(phone, { t: "up", d: { k: "i", v: [active ? sign * 0.35 : 0, 0, 0, 0, 0, i + 1] } });
    const times = await Promise.all(readings);
    samples.push(Math.max(...times) - before);
    await wait(active ? 85 : 180);
  }
  console.log("Steering to both display sockets (ms)", samples.map((t) => t.toFixed(1)).join(", "));
} finally {
  for (const socket of sockets) socket.close();
}
