// Exercise all three client entries against one isolated room. Run after pnpm build.
const { chromium } = require("playwright");
const { once } = require("node:events");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
(async () => {
  const { server } = await import("../src/local.js");
  const { createServer, preview } = await import("vite");
  const backend = server(":memory:").listen(0, "127.0.0.1");
  let dev, build, browser;
  try {
    await once(backend, "listening");
    process.env.DT_BACKEND_PORT = String(backend.address().port);
    const native = "http://127.0.0.1:" + backend.address().port;
    dev = await createServer({
      server: { port: 0, strictPort: false },
      logLevel: "error",
    });
    await dev.listen();
    build = await preview({
      preview: { port: 0, strictPort: false },
      logLevel: "error",
    });
    const urls = [
      build.resolvedUrls.local[0],
      dev.resolvedUrls.local[0],
      native,
    ];
    for (const file of ["walnut.glb", "salon.glb", "case.glb"]) {
      const source = fs.readFileSync(path.join("web", "art", file));
      assert.ok(
        source.equals(
          fs.readFileSync(path.join("dist", "client", "art", file)),
        ),
      );
    }
    assert.ok(!fs.readdirSync("dist/client/art").some((f) => /^hero/.test(f)));
    browser = await chromium.launch({ channel: "msedge" });
    const errors = [];
    const pages = [];
    let code;
    for (const [index, url] of urls.entries()) {
      const page = await browser.newPage({
        viewport: { width: 1440, height: 810 },
      });
      pages.push(page);
      page.setDefaultTimeout(15000);
      page.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
      });
      page.on("pageerror", (e) => errors.push(e.message));
      await page.goto(url);
      await page.waitForSelector('#table[data-case="ready"]');
      assert.equal(
        await page.locator("#home").getAttribute("data-client"),
        index === 2 ? null : "react",
      );
      if (index === 0 && process.env.DT_SHOTS) {
        await page.waitForTimeout(700);
        await page.screenshot({
          path: path.join(process.env.DT_SHOTS, "lobby.png"),
        });
      }
      await page.fill("#nickname", "牌友" + index);
      await page.click('[data-action="theme:2"]');
      await page.waitForSelector(
        '[data-action="theme:2"][aria-pressed="true"]',
      );
      await page.click("#visit");
      for (const view of ["seat", "side", "lamp", "room"]) {
        await page.click('[data-view="' + view + '"]');
        await page.waitForSelector(
          '[data-view="' + view + '"][aria-pressed="true"]',
        );
      }
      await page.keyboard.press("Escape");
      await page.waitForSelector("#visit:focus");
      assert.equal(await page.inputValue("#nickname"), "牌友" + index);
      if (index === 0) {
        await page.click("#create");
        await page.waitForSelector("#room nav");
        code = new URL(page.url()).searchParams.get("room");
        assert.match(code, /^\d{6}$/);
      } else {
        await page.click("#join");
        await page.fill("#code", code);
        await page.click("#enter");
        await page.waitForSelector("#room nav");
      }
    }
    const host = pages[0];
    await host.locator(".player:not(.vacant)").nth(2).waitFor();
    await host.click("[data-action=bots]");
    await host.click("[data-action=fillBots]");
    for (const [i, page] of pages.entries()) {
      await page.waitForSelector(".botTag");
      await page
        .locator(".wait p")
        .filter({ hasText: i + 1 + " / 4" })
        .waitFor();
      await page.click("[data-action=ready]");
    }
    for (const page of pages) {
      await page.waitForSelector(".hand");
      assert.equal(await page.locator(".hand button").count(), 27);
      assert.equal(
        await page
          .locator(".player .info")
          .filter({ hasText: "10+ 张" })
          .count(),
        3,
      );
    }
    await host.waitForTimeout(1050);
    if (process.env.DT_SHOTS)
      await host.screenshot({
        path: path.join(process.env.DT_SHOTS, "mixed.png"),
      });
    const ids = () =>
      host
        .locator(".hand button")
        .evaluateAll((list) => list.map((b) => b.dataset.card));
    const before = await ids();
    await host.locator(".hand button").nth(5).press("Space");
    await host.evaluate(async () => {
      for (let i = 0; i < 8; i++) {
        document.querySelector('[data-action="smart"]').click();
        await new Promise(requestAnimationFrame);
      }
    });
    await host.waitForTimeout(400);
    assert.deepEqual(await ids(), before);
    assert.equal(
      await host.locator(".hand .up").getAttribute("data-card"),
      before[5],
    );
    await host.reload();
    await host.waitForSelector("#table[data-case=ready]");
    await host.waitForSelector(".hand");
    assert.deepEqual(await ids(), before);
    assert.deepEqual(errors, []);
    console.log(
      "OK React build + Vite dev + native + bot, same room, restored hand and 3 GLBs",
    );
  } finally {
    await browser?.close();
    await build?.close();
    await dev?.close();
    backend.close();
  }
})();
