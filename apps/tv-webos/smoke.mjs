import assert from "node:assert/strict";
import { chromium } from "playwright";

const base = new URL(process.argv[2] || "http://localhost:5173").origin;
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
try {
  const tv = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const p = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  if (process.env.LEGACY)
    await tv.addInitScript(() => {
      for (const [object, names] of [
        [Array.prototype, ["at", "flat", "flatMap"]],
        [String.prototype, ["at", "matchAll", "replaceAll"]],
        [Object, ["fromEntries", "hasOwn"]],
        [Intl, ["ListFormat"]],
        [CanvasRenderingContext2D.prototype, ["roundRect"]],
        [Element.prototype, ["replaceChildren"]],
        [DocumentFragment.prototype, ["replaceChildren"]],
      ]) {
        for (const name of names) Reflect.deleteProperty(object, name);
      }
    });
  const errors = [];
  const connections = [];
  const reports = [];
  tv.on("websocket", (ws) => {
    connections.push(ws.url());
    ws.on("framesent", ({ payload }) => {
      const message = JSON.parse(String(payload));
      if (message.t === "frames") reports.push(message.webos);
    });
  });
  tv.on("pageerror", (err) => {
    errors.push(err.message);
    console.error(err.message.slice(0, 200));
  });
  tv.setDefaultTimeout(20000);
  await tv.goto(new URL("./dist/app/index.html", import.meta.url).href);
  await tv.waitForFunction(() => document.activeElement.id === "connect");
  await tv.screenshot({ path: "apps/tv-webos/dist/setup.png" });
  await tv.keyboard.press("ArrowUp");
  assert.equal(await tv.evaluate(() => document.activeElement.id), "address");
  await tv.fill("#address", "https://user:pw@example.com/bad");
  await tv.keyboard.press("Enter");
  await tv.waitForSelector("#message.error");
  assert.equal(connections.length, 0);
  await tv.fill("#address", base);
  await tv.keyboard.press("Enter");
  const lobby = async () => {
    await tv.waitForSelector("#shell", { state: "hidden" });
    await tv.waitForFunction(() => /^[A-Z0-9]{4}$/.test(document.querySelector(".ticket .code")?.textContent || ""));
    assert.ok((await tv.locator(".ticket .address").innerText()).includes(new URL(base).hostname));
    assert.equal(await tv.evaluate(() => localStorage.getItem("revansh.server")), base);
  };
  await lobby();
  await tv.evaluate(() => document.dispatchEvent(new KeyboardEvent("keydown", { keyCode: 461 })));
  await tv.keyboard.press("ArrowRight");
  assert.equal(await tv.evaluate(() => document.activeElement.id), "pairScreens");
  await tv.keyboard.press("ArrowRight");
  await tv.keyboard.press("Enter");
  await tv.waitForSelector("#address");
  await tv.click("#cancel");
  assert.ok(await tv.isHidden("#tvStats"));
  await tv.keyboard.press("Escape");
  assert.equal(await tv.textContent("#quality"), "Quality · Auto");
  await tv.focus("#quality");
  for (const mode of ["High", "Balanced", "Performance"]) {
    await tv.keyboard.press("Enter");
    assert.equal(await tv.textContent("#quality"), `Quality · ${mode}`);
  }
  await tv.click("#statsToggle");
  await tv.waitForFunction(() => document.querySelector("#tvStats")?.textContent.includes("FPS"));
  await lobby();
  await tv.reload();
  await lobby();
  await tv.keyboard.press("Escape");
  assert.ok(await tv.isVisible("#tvStats"));
  await tv.waitForFunction(() => document.querySelector("#tvStats")?.textContent.includes("Performance"));
  assert.equal(await tv.textContent("#quality"), "Quality · Performance");
  await tv.click("#quality");
  await tv.waitForFunction(() => document.querySelector("#tvStats")?.textContent.includes("Auto · Balanced"));
  await tv.click("#statsToggle");
  assert.ok(await tv.isHidden("#tvStats"));
  await tv.keyboard.press("Escape");
  await tv.click("#edit");
  await tv.fill("#address", "127.0.0.1:1");
  await tv.click("#connect");
  await tv.waitForSelector("#retry");
  assert.equal(await tv.evaluate(() => localStorage.getItem("revansh.server")), base);
  await tv.reload();
  await lobby();
  const code = await tv.locator(".ticket .code").textContent();
  await p.goto(`${base}/play?room=${code}`);
  await p.getByText("Čeština", { exact: true }).click();
  await p.getByText("Připojit se", { exact: true }).click();
  await p.getByText("Nastavení", { exact: true }).waitFor();
  await tv.waitForFunction(() => document.documentElement.lang === "cs");
  await tv.screenshot({ path: "apps/tv-webos/dist/lobby.png" });
  await p.getByText("Začít", { exact: false }).first().click();
  await p.getByText("Jdu na to!", { exact: true }).click();
  await p.getByText("Menu", { exact: true }).first().waitFor();
  await p.waitForTimeout(2000);
  await tv.keyboard.press("Escape");
  assert.ok(await tv.isVisible("#resume"));
  assert.ok(await tv.isHidden("#pairScreens"));
  await tv.keyboard.press("Escape");
  await tv.screenshot({ path: "apps/tv-webos/dist/game.png" });
  await tv.waitForTimeout(5100);
  assert.ok(
    reports.some((r) => r?.humans === 1 && r.bots > 0 && r.initMs >= 0 && r.width > 0 && r.preset === "balanced"),
  );
  assert.deepEqual(errors, []);
  console.log("Setup, remote, reconnect, failed switch, phone join and match start passed", base);
} finally {
  await browser.close();
}
