// Optional live test. DT_FULL=1 plays through a complete deal against three bots.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const base = process.env.DT_URL || "http://127.0.0.1:8788";
async function main() {
  const b = await chromium.launch({ channel: "msedge" });
  try {
    const errors = [];
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
    p.setDefaultTimeout(25000);
    p.on("pageerror", (e) => errors.push(e.message));
    const action = (t) => p.locator('[data-action="' + t + '"]');
    const click = (t) => action(t).click();
    const shot = async (name, width, height) => {
      if (width) {
        await p.setViewportSize({ width, height });
        await p.evaluate(
          () =>
            new Promise((resolve) =>
              requestAnimationFrame(() =>
                requestAnimationFrame(() => resolve()),
              ),
            ),
        );
      }
      if (process.env.DT_SHOTS) {
        await p.waitForTimeout(300);
        await p.screenshot({
          path: process.env.DT_SHOTS + "/" + name + ".png",
        });
      }
    };
    await p.goto(base);
    await p.fill("#nickname", "阿夏");
    await click("create");
    await action("bots").waitFor();
    await shot("waiting", 568, 320);
    await click("bots");
    const difficulty = process.env.DT_DIFFICULTY || "normal";
    const name = { easy: "简单", normal: "普通", hard: "困难" }[difficulty];
    assert.ok(name);
    await click("difficulty:" + difficulty);
    await p
      .locator(
        '[data-action="difficulty:' + difficulty + '"][aria-pressed="true"]',
      )
      .waitFor();
    await click("addBot:1");
    await action("removeBot:1").waitFor();
    await shot("shortPanel");
    await click("removeBot:1");
    await action("addBot:1").waitFor();
    await shot("panel", 1280, 720);
    await click("fillBots");
    await p.locator(".botTag").nth(2).waitFor();
    assert.deepEqual(
      await p.locator(".botTag").allTextContents(),
      Array(3).fill("AI · " + name),
    );
    await shot("seats");
    await click("ready");
    await p.waitForSelector(".hand");
    await action("hint").waitFor();
    await p.waitForTimeout(800);
    const ids = () =>
      p
        .locator(".hand .card")
        .evaluateAll((nodes) => nodes.map((n) => n.dataset.card));
    const original = await ids();
    assert.equal(original.length, 27);
    await p.waitForSelector('#table[data-furniture="walnut"]');
    await shot("live");
    await p.locator(".row .card").first().press("Space");
    await click("smart");
    await p.waitForSelector(".packFirst");
    assert.equal(await p.locator(".up").getAttribute("data-card"), original[0]);
    assert.deepEqual((await ids()).sort(), original.slice().sort());
    await click("clear");
    await p.waitForTimeout(350);
    const first = p.locator(".packFirst").first();
    await first.dblclick({ position: { x: 12, y: 16 } });
    assert.ok((await p.locator(".hand .up").count()) >= 2);
    await shot("smart");
    await click("clear");
    for (const [w, h] of [
      [390, 844],
      [320, 568],
      [667, 375],
      [568, 320],
      [844, 390],
      [1440, 900],
    ]) {
      await shot("smart" + w, w, h);
      const bad = await p.evaluate(() =>
        [
          ...document.querySelectorAll(
            ".actions button,.handtools button,.hand .corner:not(.inverted)",
          ),
        ]
          .filter((el) => {
            const { x, y, width, height } = el.getBoundingClientRect();
            return !el
              .closest("button")
              .contains(
                document.elementFromPoint(x + width / 2, y + height / 2),
              );
          })
          .map((el) => el.outerHTML.substring(0, 70)),
      );
      assert.deepEqual(
        bad,
        [],
        "Obstructed controls at " + w + "×" + h + ": " + bad.join(", "),
      );
      if (w === 390) {
        const client = await p.context().newCDPSession(p);
        await client.send("Emulation.setTouchEmulationEnabled", {
          enabled: true,
        });
        const { x, y } = await p.locator(".packFirst").first().boundingBox();
        for (let i = 0; i < 2; i++) {
          await client.send("Input.dispatchTouchEvent", {
            type: "touchStart",
            touchPoints: [{ x: x + 8, y: y + 18 }],
          });
          await client.send("Input.dispatchTouchEvent", {
            type: "touchEnd",
            touchPoints: [],
          });
        }
        assert.ok((await p.locator(".hand .up").count()) >= 2);
        await client.send("Emulation.setTouchEmulationEnabled", {
          enabled: false,
        });
        await client.detach();
        await click("clear");
      }
    }
    await click("smart");
    assert.deepEqual(await ids(), original);
    await click("smart");
    await p.reload();
    await action("hint").waitFor();
    assert.deepEqual(
      await p.locator(".botTag").allTextContents(),
      Array(3).fill("AI · " + name),
    );
    assert.equal(await action("smart").getAttribute("aria-pressed"), "true");
    // Random deals can leave us unable to beat a robot's opening play.
    await p.evaluate(() => {
      new MutationObserver(() =>
        document.querySelector('[data-action="option:0"]')?.click(),
      ).observe(document.querySelector("#panel"), { childList: true });
    });
    await click("hint");
    const canPlay = await action("play").isEnabled();
    await click(canPlay ? "play" : "pass");
    await p.waitForSelector(".south:not(.turn)");
    await action("hint").waitFor();
    if (canPlay) assert.ok((await ids()).length < 27);
    else assert.equal((await ids()).length, 27);
    if (process.env.DT_FULL) {
      await p.evaluate(() => {
        const act = (t) => document.querySelector('[data-action="' + t + '"]');
        const tick = () => {
          if (act("ready")) {
            mo.disconnect();
            return;
          }
          if (!act("play")) return;
          act("clear").click();
          act("hint").click();
          if (!act("play").disabled) act("play").click();
          else act("pass").click();
        };
        // React keeps the room and arena mounted. Ignore timer and selection updates.
        const mo = new MutationObserver((records) => {
          const action = '[data-action="play"],[data-action="ready"]';
          if (
            records.some((record) =>
              Array.from(record.addedNodes).some(
                (node) =>
                  node.nodeType === 1 &&
                  (node.matches(action) || node.querySelector(action)),
              ),
            )
          )
            tick();
        });
        mo.observe(document.querySelector("#room"), {
          childList: true,
          subtree: true,
        });
        tick();
      });
      await action("ready").waitFor({ timeout: 420000 });
      await shot("settlement");
      await click("ready");
      await p.waitForSelector(".hand");
      await p.waitForTimeout(2200);
      if (await action("return").count()) {
        await p.locator(".allowed").first().press("Space");
        await click("return");
      }
      await p.waitForSelector(".playzone");
      console.log("settled and restarted");
    }
    assert.deepEqual(errors, []);
    console.log(
      "OK: bot seats, smart groups, restore, reconnect and automated turns",
    );
  } finally {
    await b.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
