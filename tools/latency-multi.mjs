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
  menu("ready");
  send(other, { t: "up", d: { k: "m", m: { do: "ready" } } });
  await until(a, (m) => m.data?.changes?.phase?.[0] === "open");
  const samples = [];
  // A held button changes charge from -1 to 0, then the release returns it to -1.
  for (let i = 0; i < 8; i++) {
    const down = i % 2 === 0;
    const readings = [a, b].map((ws) =>
      until(ws, (m) => {
        const charge = m.data?.changes?.players?.[0]?.charge;
        return (down ? charge >= 0 : charge === -1) && performance.now();
      }),
    );
    const before = performance.now();
    send(phone, { t: "up", d: { k: "i", v: [0, 0, down ? 1 : 0, 1 + (i >> 1), 0, i + 1] } });
    const times = await Promise.all(readings);
    samples.push(Math.max(...times) - before);
    await wait(down ? 100 : 1200);
  }
  console.log("Button to both display sockets (ms)", samples.map((t) => t.toFixed(1)).join(", "));
} finally {
  for (const socket of sockets) socket.close();
}
