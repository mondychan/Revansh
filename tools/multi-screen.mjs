import assert from "node:assert/strict";
import { once } from "node:events";
import { setTimeout as wait } from "node:timers/promises";
import { chromium } from "playwright";
import { WebSocket } from "ws";

const base = process.argv[2] ?? "http://localhost:5173";
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
const phones = [];
const errors = [];
async function tv(packaged = false) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.setDefaultTimeout(15000);
  page.on("pageerror", (err) => {
    errors.push(err.message);
    console.error(err.message.slice(0, 120));
  });
  page.on("console", (msg) => {
    if (msg.type() === "error") console.error(msg.text().slice(0, 140));
  });
  if (packaged) {
    await page.goto(new URL("../apps/tv-webos/dist/app/index.html", import.meta.url).href);
    await page.fill("#address", base);
    await page.click("#connect");
  } else await page.goto(base);
  await page.waitForFunction(() => window.__gamerr?.phase === "lobby");
  return page;
}
const send = (phone, doIt, args = {}) =>
  phone.send(JSON.stringify({ t: "up", d: { k: "m", m: { do: doIt, ...args } } }));
const state = (page) =>
  page.evaluate(() => {
    const s = window.__gamerr.session;
    return {
      code: s.code,
      pin: s.pin,
      step: s.match?.steps,
      game: s.game.id,
      phase: s.phase,
      ready: window.__gamerr.ready,
      teams: s.match?.setup.seats.map((p) => p.team),
      state: s.match?.state,
    };
  });
try {
  const first = await tv();
  await first.click(".display-toggle");
  await first.getByText("Create shared room", { exact: true }).click();
  await first.waitForFunction(() => window.__gamerr?.session.pin);
  const { code, pin } = await state(first);
  assert.match(pin, /^\d{8}$/);
  const second = await tv(process.env.WEBOS === "1");
  await second.keyboard.press("Enter");
  let secondSocket;
  second.on("websocket", (socket) => {
    if (socket.url().endsWith("/ws")) secondSocket = socket;
  });
  await second.fill(".display-menu input", pin);
  await second.getByText("Join", { exact: true }).click();
  await second.waitForFunction(() => window.__gamerr?.session.pin);
  assert.equal((await state(second)).code, code);
  const ids = [];
  for (const page of [first, second]) {
    const label = await page
      .locator(".ticket .qr")
      .first()
      .evaluate((el) => el.outerHTML.slice(0, 450));
    ids.push(Number(label.match(/screen=(\d+)/)?.[1]));
    assert.ok(ids.at(-1), label);
  }
  assert.notEqual(ids[0], ids[1]);
  for (let i = 0; i < 4; i++) {
    const phone = new WebSocket(`${base.replace(/^http/, "ws")}/ws`);
    phones.push(phone);
    await once(phone, "open");
    phone.send(JSON.stringify({ t: "join", code, screen: ids[i % 2], name: `Test ${i}` }));
  }
  await first.waitForFunction(() => window.__gamerr.players === 4);
  const host = phones[0];
  send(host, "pick", { game: "mind-dial" });
  send(host, "start");
  await second.waitForFunction(() => window.__gamerr.phase === "how");
  const teams = (await state(second)).teams;
  assert.equal(teams[0], teams[2]);
  assert.equal(teams[1], teams[3]);
  assert.notEqual(teams[0], teams[1]);
  send(host, "lobby");
  send(host, "pick", { game: "bumper-arena" });
  send(host, "length", { length: "quick" });
  send(host, "start");
  await second.waitForFunction(
    () => window.__gamerr.session.game.id === "bumper-arena" && window.__gamerr.phase === "how",
  );
  for (const p of phones) send(p, "ready");
  await second.waitForFunction(() => window.__gamerr.phase === "playing" && window.__gamerr.ready);
  await first.waitForFunction(() => window.__gamerr.phase === "playing" && window.__gamerr.ready);
  await wait(1500);
  await second.waitForFunction(() => window.__gamerr.session.match.state.phase === "open");
  const start = performance.now();
  const changed = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("No response to pad")), 3000);
    const observer = (message) => {
      const packet = JSON.parse(message.payload);
      if (packet.t === "display" && packet.data.changes?.players?.[0]?.charge >= 0) {
        clearTimeout(timer);
        resolve(performance.now() - start);
      }
    };
    secondSocket.on("framereceived", observer);
  });
  host.send(JSON.stringify({ t: "up", d: { k: "i", v: [0, 0, 1, 1, 0, 1] } }));
  console.log("Pad to TV WebSocket in ms", Math.round(await changed));
  host.send(JSON.stringify({ t: "up", d: { k: "i", v: [0, 0, 0, 1, 0, 2] } }));

  send(host, "pause", { on: true });
  for (const p of [first, second]) await p.waitForFunction(() => window.__gamerr.session.menuOpen);
  const paused = await state(first);
  assert.ok(paused.step > 0);
  assert.deepEqual(await state(second), paused);
  console.log("Team QR, 4 players, 2 TVs, identical paused game at step", paused.step);
  await first.close();
  send(host, "pause", { on: false });
  await second.waitForFunction((n) => window.__gamerr.session.match.steps > n + 10, paused.step);
  await second.reload();
  await second.waitForFunction(() => window.__gamerr?.phase === "playing" && window.__gamerr.ready);
  assert.equal((await state(second)).code, code);
  send(host, "lobby");
  await second.waitForFunction(() => window.__gamerr.phase === "lobby");
  assert.deepEqual(errors, []);
  console.log("Primary TV closed, last TV reloaded, game continued and returned to lobby");
} finally {
  for (const phone of phones) phone.close();
  await browser.close();
}
