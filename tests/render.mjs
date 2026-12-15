import { chromium } from "playwright-core";
import { resolve } from "node:path";
import { mkdir, writeFile } from "node:fs/promises";
await mkdir("/tmp/qa", { recursive: true });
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
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
  });
  page.on("pageerror", (e) => console.error(e));
  page.on("console", (e) => console.log(e.text().slice(0, 250)));
  await page.route("**/*", (r) =>
    r.fulfill({
      path: resolve("dist", "." + new URL(r.request().url()).pathname),
    }),
  );
  await page.goto("https://app.test/index.html");
  const shot = (name) => page.screenshot({ path: "/tmp/qa/" + name + ".png" });
  await page.waitForTimeout(1800);
  await shot("first");
  for (let n = 1; n <= 10; n++) {
    if (n > 1) {
      await page.tap("#map");
      await page
        .locator(".grid button")
        .nth(n - 1)
        .tap();
      await page.waitForTimeout(1200);
    }
    await shot("level" + n);
    await page.tap("nav button");
    await page.touchscreen.tap(185, 514);
    await page.touchscreen.tap(195, 733);
    await page.waitForTimeout(850);
    const strip = await page.evaluate(async () => {
      const canvas = document.createElement("canvas"),
        c = canvas.getContext("2d");
      canvas.width = 8 * 160;
      canvas.height = 346;
      for (let i = 0; i < 8; i++)
        await new Promise((resolve) =>
          requestAnimationFrame(() => {
            for (let layer of document.querySelectorAll("canvas"))
              c.drawImage(layer, i * 160, 0, 160, 346);
            resolve();
          }),
        );
      return canvas.toDataURL("image/png").split(",")[1];
    });
    await writeFile("/tmp/qa/strip" + n + ".png", Buffer.from(strip, "base64"));
    await shot("battle" + n);
    console.log("done", n);
  }
} finally {
  await browser.close();
}
