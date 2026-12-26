import assert from "node:assert/strict";
import { chromium } from "playwright";

const origin = new URL(process.argv[2] || "http://127.0.0.1:19537").origin;
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
const errors = [];
async function tv() {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.setDefaultTimeout(15000);
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript((server) => localStorage.setItem("revansh.server", server), origin);
  await page.goto(new URL("./dist/app/index.html", import.meta.url).href);
  await page.waitForSelector("#shell", { state: "hidden" });
  await page.waitForSelector(".display-toggle");
  return page;
}
const press = (page, key) => page.keyboard.press(key);
const back = (page) => page.evaluate(() => document.dispatchEvent(new KeyboardEvent("keydown", { keyCode: 461 })));
const focus = (page) => page.evaluate(() => document.activeElement.textContent);
try {
  const first = await tv();
  for (const arrow of ["ArrowUp", "ArrowLeft", "ArrowRight", "ArrowDown"]) {
    await press(first, arrow);
    assert.ok(await first.locator(".display-toggle:focus").count());
  }
  await first.evaluate(() => {
    const stats = document.querySelector("#tvStats");
    stats.hidden = false;
    stats.textContent = [
      "Auto · Balanced   1920×1080",
      "60 FPS · Frame work 14%",
      "Longest frame 30 ms",
      ...Array.from({ length: 8 }, (_, i) => `P${i + 1}   WebRTC   21 ms`),
    ].join("\n");
    document.querySelectorAll(".seats li").forEach((el, i) => {
      el.className = "seat";
      el.textContent = `Player ${i + 1}`;
    });
  });
  for (const width of [1280, 1920, 3840]) {
    await first.setViewportSize({ width, height: (width * 9) / 16 });
    await first.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const button = await first.locator(".display-toggle").boundingBox();
    assert.ok(button.x > width * 0.75 && button.y < width * 0.07);
    for (const selector of ["#tvStats", ".seats", ".rating", ".poster .brand"]) {
      const area = await first.locator(selector).boundingBox();
      assert.ok(area.y >= button.y + button.height + 4 || area.x + area.width + 4 <= button.x, selector);
    }
    if (width === 1280) await first.screenshot({ path: "apps/tv-webos/dist/nav.png" });
  }
  await first.setViewportSize({ width: 1280, height: 720 });
  await first.evaluate(() => {
    document.querySelector("#tvStats").hidden = true;
  });
  await press(first, "Enter");
  await first.waitForSelector(".display-menu button:focus");
  await back(first);
  assert.ok(await first.locator(".display-toggle:focus").count());
  await back(first);
  await press(first, "ArrowDown");
  assert.equal(await focus(first), "Screens");
  await press(first, "Enter");
  await first.waitForSelector(".display-menu button:focus");
  await press(first, "Enter");
  await first.waitForFunction(() => /^TV · [0-9]{8}$/.test(document.querySelector(".display-toggle")?.textContent));
  const pin = (await first.textContent(".display-toggle")).slice(-8);
  const second = await tv();
  await press(second, "ArrowDown");
  await press(second, "Enter");
  await press(second, "ArrowDown");
  await press(second, "Enter");
  await second.waitForSelector(".tv-keypad button:focus");
  await press(second, "Enter");
  await back(second);
  assert.equal(await second.inputValue(".display-menu input:focus"), "1");
  await press(second, "Enter");
  await press(second, "ArrowUp");
  assert.equal(await focus(second), "⌫");
  await press(second, "Enter");
  assert.equal(await second.inputValue(".display-menu input"), "");
  let cell = 9;
  for (const digit of pin) {
    const target = "123456789_0".indexOf(digit);
    while (cell % 3 !== target % 3) {
      await press(second, "ArrowRight");
      cell = cell - (cell % 3) + ((cell + 1) % 3);
    }
    while (cell !== target) {
      await press(second, "ArrowDown");
      cell = (cell + 3) % 12;
    }
    assert.equal(await focus(second), digit);
    await press(second, "Enter");
  }
  assert.equal(await second.inputValue(".display-menu input"), pin);
  assert.equal(await focus(second), "Join");
  await press(second, "Enter");
  await second.waitForFunction(
    (code) => document.querySelector(".display-toggle")?.textContent === `TV · ${code}`,
    pin,
  );
  await second.click(".display-toggle");
  await second.click(".display-menu input");
  await second.click(".tv-keypad button");
  assert.equal(await second.inputValue(".display-menu input"), "1");
  await second.getByRole("button", { name: "OK", exact: true }).click();
  await second.getByRole("button", { name: "Close", exact: true }).click();
  assert.ok(await second.isHidden(".display-menu"));
  assert.deepEqual(errors, []);
  console.log("Two screens paired using only D-pad, OK and Back");
} finally {
  await browser.close();
}
