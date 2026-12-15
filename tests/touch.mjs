import { chromium } from "playwright-core";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: [
    "--no-sandbox",
    "--enable-unsafe-swiftshader",
    "--use-angle=swiftshader",
  ],
});
try {
  let page = await browser.newPage({
    viewport: { width: 360, height: 640 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
  });
  let errors = [];
  page.on("pageerror", (e) => errors.push(e));
  await page.route("**/*", (r) =>
    r.fulfill({
      path: resolve("dist", "." + new URL(r.request().url()).pathname),
    }),
  );
  await page.goto("https://app.test/index.html");
  await page.waitForTimeout(1300);
  const shot = (name) => page.screenshot({ path: "/tmp/" + name + ".png" });
  await shot("small");
  let session = await page.context().newCDPSession(page);
  async function drag(x, y, u, v) {
    for (let [type, touchPoints] of [
      ["touchStart", [{ x, y }]],
      ["touchMove", [{ x: u, y: v }]],
      ["touchEnd", []],
    ])
      await session.send("Input.dispatchTouchEvent", { type, touchPoints });
    await page.waitForTimeout(310);
  }
  await drag(150, 600, 113, 330);
  await shot("joined");
  assert.equal(await page.textContent("#balance b"), "5");
  await drag(113, 330, 145, 370);
  await drag(102, 405, 145, 370);
  await shot("rope");
  await page.tap("#help");
  await shot("help");
  await page.tap("article button");
  await page.tap("#speed");
  await page.touchscreen.tap(180, 547);
  await page.waitForTimeout(1600);
  await shot("smallfight");
  await page.tap("#pause");
  await page.tap("article button:nth-of-type(2)");
  await page.waitForFunction(
    () => document.querySelector("#balance b").textContent === "8",
    null,
    { timeout: 5000 },
  );
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
