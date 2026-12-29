// Old skin preferences must not reactivate portraits. Exercise 2D / GLB mixed play.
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
    await p.addInitScript(() => (sessionStorage.dtEncore = "1"));
    await p.goto(base);
    await p.waitForSelector("body.spatial #table");
    await shot("club-mobile");
    assert.equal(await p.locator("#home img.art").count(), 0);
    for (let i = 0; i < 5; i++) await p.locator("h1").tap();
    assert.equal(await p.locator(".encore,#backToClub").count(), 0);
    await act(p, "theme:2");
    const tableModule = /\/table(?:-[\w-]+)?\.js(?:\?.*)?$/;
    await p.route(tableModule, (route) => route.abort());
    await shot("club-theme");
    await p.reload();
    await p.getByText(/兼容牌桌/).waitFor();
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
    await p.waitForSelector("#room nav");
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
    await shot("compatibility");
    assert.equal(await p.locator("img.art").count(), 0);
    await p.unroute(tableModule);
    await p.goto(base);
    await p.waitForSelector('#table[data-furniture="walnut"]');
    await p.waitForSelector("body.spatial #table");
    assert.equal(await p.locator(".encore").count(), 0);
    assert.deepEqual(errors, []);
    console.log(
      "OK: portraits disabled, theme persistence, compatible and GLB clients in one room",
    );
  } finally {
    await browser.close();
  }
})();
