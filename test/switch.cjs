const { chromium } = require("playwright");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({ channel: "msedge" });
  try {
    const p = await browser.newPage({ viewport: { width: 1440, height: 810 } });
    const errors = [];
    p.on("pageerror", (e) => {
      console.log(e.message);
      errors.push(e.message);
    });
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    p.setDefaultTimeout(15000);
    await p.addInitScript(() => {
      const keys = new Set();
      window.listeners = () => keys.size;
      for (const op of ["addEventListener", "removeEventListener"]) {
        const original = document[op];
        document[op] = function (type, fn, ...rest) {
          if (type === "keydown" && fn.name === "onKey")
            keys[op === "addEventListener" ? "add" : "delete"](fn);
          return original.call(this, type, fn, ...rest);
        };
      }
    });
    await p.goto(process.env.DT_URL || "http://127.0.0.1:8788");
    const ready = () =>
      p.waitForSelector("body.spatial #table[data-case=ready]");
    await ready();
    const settings = () => p.click("#home [data-action=settings]");
    const close = () => p.click("[data-action=close]");
    const mode = async (on) => {
      await p.selectOption("[data-pref=spatial]", String(on));
      if (!on) {
        assert.equal(await p.locator("#table").count(), 0);
        assert.equal(await p.evaluate(() => window.listeners()), 0);
        assert.ok(await p.locator("#visit").isHidden());
      }
    };
    await settings();
    for (const file of ["walnut", "salon", "case"]) {
      await mode(false);
      let resume;
      const blocked = new Promise((r) => (resume = r));
      const pending = p.waitForRequest("**/" + file + ".glb");
      await p.route(
        "**/" + file + ".glb",
        async (r) => {
          await blocked;
          await r.continue();
        },
        { times: 1 },
      );
      await mode(true);
      await pending;
      await p.evaluate(
        () => (window.previous = document.querySelector("#table")),
      );
      await mode(false);
      resume();
      await p.waitForTimeout(1000);
      assert.equal(
        await p.evaluate(
          (file) =>
            window.previous.dataset[file === "walnut" ? "furniture" : file],
          file,
        ),
        "loading",
      );
      await mode(true);
      await ready();
      assert.equal(await p.locator("#table").count(), 1);
      assert.equal(await p.evaluate(() => window.listeners()), 1);
      await close();
      await p.click("#visit");
      await p.keyboard.press("Escape");
      await settings();
      console.log("disposed during", file);
    }
    await close();
    for (const a of ["create", "bots", "fillBots", "ready"])
      await p
        .locator("[data-action=" + a + "]")
        .first()
        .click();
    await p.waitForSelector(".hand");
    await p.waitForTimeout(1200);
    const ids = () =>
      p
        .locator(".hand [data-card]")
        .evaluateAll((nodes) => nodes.map((el) => el.dataset.card));
    const before = await ids();
    assert.equal(before.length, 27);
    await p.locator(".hand button").nth(5).press("Space");
    for (const on of [false, true, false, true]) {
      await p.click("#room [data-action=settings]");
      await mode(on);
      if (on) await ready();
      await close();
      await p.waitForTimeout(500);
      assert.deepEqual(await ids(), before);
      assert.equal(
        await p.locator(".hand .up").getAttribute("data-card"),
        before[5],
      );
      if (process.env.DT_SHOTS)
        await p.screenshot({
          path: process.env.DT_SHOTS + (on ? "/live.png" : "/flat.png"),
        });
    }
    assert.deepEqual(errors, []);
    console.log(
      "OK active room 4 switches, same 27 IDs and selection, no stale listeners or console errors",
    );
  } finally {
    await browser.close();
  }
})();
