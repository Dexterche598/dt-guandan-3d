// Verify the hidden skin stays local to the tab, including in a mixed room.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({ channel: "msedge" });
  const base = process.env.DT_URL || "http://127.0.0.1:8788";
  try {
    const p = await browser.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e));
    p.setDefaultTimeout(13000);
    const shot = async (name) => {
      if (process.env.DT_SHOTS) {
        await p.waitForTimeout(900);
        await p.screenshot({
          path: process.env.DT_SHOTS + "/" + name + ".png",
        });
      }
    };
    const act = (page, a) =>
      page
        .locator('[data-action="' + a + '"]')
        .first()
        .click();
    await p.goto(base);
    await p.waitForSelector("body.spatial #table");
    await shot("club-mobile");
    assert.equal(await p.locator("#home img.art").count(), 0);
    for (let i = 0; i < 5; i++) await p.locator("h1").tap();
    await p.waitForSelector(".encore #backToClub");
    await act(p, "theme:2");
    await shot("classic-mobile");
    await p.reload();
    await p.waitForSelector(".encore #backToClub");
    assert.equal(await p.locator("body").getAttribute("data-theme"), "2");
    assert.equal(await p.locator("#table").count(), 0);
    const q = await browser.newPage();
    q.on("pageerror", (e) => errors.push(e));
    await q.goto(base);
    await q.waitForSelector("body.spatial #table");
    assert.equal(await q.locator("body").getAttribute("data-theme"), "0");
    await act(q, "create");
    await q.waitForSelector("#room nav");
    const invite = q.url();
    await p.goto(invite);
    await act(p, "enter");
    await p.waitForSelector("#room .player:not(.vacant) .portrait img");
    await q.locator(".player:not(.vacant)").nth(1).waitFor();
    await act(q, "bots");
    await act(q, "fillBots");
    await p.locator(".botTag").nth(1).waitFor();
    await act(p, "ready");
    await q.locator(".wait p").filter({ hasText: "3 / 4" }).waitFor();
    await act(q, "ready");
    await p.waitForSelector(".hand");
    await q.waitForSelector(".hand");
    assert.equal(await p.locator(".hand button").count(), 27);
    assert.equal(await q.locator(".hand button").count(), 27);
    assert.equal(await p.locator("#table").count(), 0);
    assert.equal(await q.locator("#room img.art").count(), 0);
    await shot("classic-play");
    await p.goto(base);
    await p.click("#backToClub");
    await p.waitForSelector("body.spatial #table");
    assert.equal(await p.locator(".encore").count(), 0);
    assert.deepEqual(errors, []);
    console.log("OK: default 3D, five taps, themes, mixed room, return to 3D");
  } finally {
    await browser.close();
  }
})();
