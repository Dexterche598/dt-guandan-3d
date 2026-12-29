const assert = require("node:assert/strict");
const { chromium } = require("playwright");
(async () => {
  const browser = await chromium.launch({ channel: "msedge" });
  const base = process.env.DT_URL || "http://127.0.0.1:8788";
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 810 },
    });
    const errors = [];
    page.on("pageerror", (e) => {
      console.log(e.message);
      errors.push(e.message);
    });
    page.on("console", (m) => {
      if (m.type() === "error") {
        console.log(m.text());
        errors.push(m.text());
      }
    });
    page.setDefaultTimeout(12000);
    const snap = async (name) => {
      await page.waitForTimeout(400);
      if (process.env.DT_SHOTS)
        await page.screenshot({
          path: process.env.DT_SHOTS + "/" + name + ".png",
        });
    };
    await page.goto(base);
    await page.waitForSelector('#table[data-salon="ready"][data-case="ready"]');
    await page.waitForTimeout(700);
    await snap("lobby");
    const prefs = await page.evaluate(() => localStorage.dtPrefs);
    await page.click("#visit");
    await snap("room");
    await page.mouse.move(426, 386);
    await page.mouse.down();
    await page.mouse.move(829, 503, { steps: 10 });
    await page.mouse.up();
    await page.mouse.wheel(0, -120);
    await snap("orbit");
    await page.keyboard.press("Escape");
    await page.waitForSelector("#create");
    await page.click("#visit");
    for (const view of ["seat", "lamp", "side"]) {
      await page.click('[data-view="' + view + '"]');
      await snap(view);
    }
    await page.keyboard.press("Escape");
    await page.waitForSelector("#create");
    await page.setViewportSize({ width: 390, height: 844 });
    await snap("lobby-mobile");
    await page.click("#visit");
    await snap("room-mobile");
    await page.click("#backHome");
    assert.equal(await page.evaluate(() => localStorage.dtPrefs), prefs);
    await page.setViewportSize({ width: 320, height: 568 });
    await page.click("#visit");
    for (const button of await page.locator("#tour button").all()) {
      const rect = await button.boundingBox();
      assert.ok(rect && rect.x >= 0 && rect.x + rect.width <= 320);
    }
    await page.click("#backHome");
    await page.route("**/case.glb", (r) => r.fulfill({ body: "missing case" }));
    await page.reload();
    await page.waitForSelector(
      '#table[data-salon="ready"][data-case="fallback"]',
    );
    await page.click("#visit");
    await page.click('[data-view="side"]');
    await page.click("#backHome");
    await page.route("**/salon.glb", (r) =>
      r.fulfill({ body: "missing geometry" }),
    );
    await page.reload();
    await page.waitForSelector(
      '#table[data-salon="fallback"][data-furniture="walnut"]',
    );
    assert.equal(await page.locator("#visit").isVisible(), false);
    for (const action of ["create", "bots", "fillBots"])
      await page
        .locator('[data-action="' + action + '"]')
        .first()
        .click();
    await page.waitForSelector("#panel", { state: "hidden" });
    assert.equal(await page.locator(".botTag").count(), 3);
    await page.click('[data-action="ready"]');
    await page.waitForSelector(".hand");
    assert.equal(await page.locator(".hand [data-card]").count(), 27);
    await page.waitForTimeout(900);
    await snap("seat-fallback");
    assert.deepEqual(errors, []);
    console.log(
      "OK: gallery, desktop and portrait, isolated preferences, missing salon with real bot room",
    );
  } finally {
    await browser.close();
  }
})();
