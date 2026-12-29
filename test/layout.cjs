const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const base = process.env.DT_URL || "http://127.0.0.1:8788";
const capture = async (p, name) => {
  if (!process.env.DT_SHOTS) return;
  await p.waitForTimeout(370);
  await p.screenshot({ path: process.env.DT_SHOTS + "/" + name + ".png" });
};
const action = (a) => '[data-action="' + a + '"]';
async function main() {
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  const players = [],
    errors = [];
  try {
    let url = base;
    for (let i = 0; i < 4; i++) {
      const p = await browser.newPage({
        viewport: { width: 1440, height: 900 },
        reducedMotion: "no-preference",
      });
      players.push(p);
      p.on("pageerror", (e) => errors.push(e.message));
      p.setDefaultTimeout(6000);
      await p.goto(url);
      await p.fill(
        i ? "#joinName" : "#nickname",
        ["小夏", "山吹", "栗子", "晚风"][i],
      );
      if (!i) {
        assert.equal(await p.title(), "放课后掼蛋");
        assert.equal(await p.locator("h1").textContent(), "放课后掼蛋");
        for (const k of [1, 2, 3, 0]) {
          await p.click(action("theme:" + k));
          await p.waitForFunction(
            (v) => document.body.dataset.theme === String(v),
            k,
          );
          await p.evaluate(async () => {
            const img = new Image();
            img.src = getComputedStyle(
              document.querySelector(".hero"),
            ).backgroundImage.split('"')[1];
            await img.decode();
          });
          await capture(p, "theme" + k);
        }
      }
      if (!i) {
        await p.setViewportSize({ width: 844, height: 390 });
        await capture(p, "lobby-mobile");
        await p.setViewportSize({ width: 390, height: 844 });
        await capture(p, "lobby-portrait");
        await p.setViewportSize({ width: 1440, height: 900 });
      }
      await p.click(i ? "#enter" : "#create");
      await p.waitForSelector("#room nav");
      assert.equal(await p.locator(".mark").textContent(), "放课后掼蛋");
      url = p.url();
    }
    await capture(players[0], "ready");
    await players[0].setViewportSize({ width: 667, height: 375 });
    await capture(players[0], "ready667");
    await players[0].setViewportSize({ width: 1440, height: 900 });
    for (const p of players) {
      await p.click(action("ready"));
      await p
        .locator(action("ready") + ':has-text("取消准备"),.hand')
        .first()
        .waitFor();
    }
    for (const p of players) await p.waitForSelector(".hand");
    const current = async () =>
      players[
        (
          await Promise.all(
            players.map((p) => p.locator(action("play")).count()),
          )
        ).indexOf(1)
      ];
    const lead = await current();
    await lead.waitForSelector("body.spatial #table");
    await lead.waitForTimeout(1000);
    const edge = lead.locator(".row [data-card]").first();
    const rest = await edge.boundingBox();
    await lead.mouse.move(rest.x + 16, rest.y + 32);
    await lead.waitForTimeout(220);
    const hover = await edge.boundingBox();
    assert.ok(hover.y < rest.y - 2, "Hover should lift the card");
    await lead.mouse.down();
    await lead.mouse.up();
    await lead.waitForTimeout(220);
    assert.ok(
      (await edge.boundingBox()).y < hover.y - 3,
      "Selection should lift further",
    );
    await lead.click(action("clear"));
    await lead.waitForTimeout(200);
    const first = lead.locator(".hand .card:not(.joker)").first();
    await (
      (await first.count()) ? first : lead.locator(".hand .card").first()
    ).click({ position: { x: 10, y: 15 } });
    await lead.click(action("play"));
    await lead.waitForSelector(".played");
    const p = await current();
    await p.click(action("hint"));
    await capture(p, "desk");
    await p.setViewportSize({ width: 844, height: 390 });
    await capture(p, "mobile");
    if (await p.locator(".up").count())
      assert.ok(await p.isEnabled(action("play")));
    const clear = async () => {
      if (await p.isEnabled(action("clear"))) await p.click(action("clear"));
    };
    await clear();
    for (const [width, height] of [
      [1440, 900],
      [1280, 720],
      [1024, 768],
      [932, 430],
      [844, 390],
      [667, 375],
      [568, 320],
      [320, 568],
      [768, 1024],
      [390, 844],
    ]) {
      await p.setViewportSize({ width, height });
      await p.waitForTimeout(375);
      const stats = await p.evaluate(() => {
        const cards = Array.from(document.querySelectorAll(".row .card"));
        const bounds = (el) => el.getBoundingClientRect();
        const blocked = Array.from(
          document.querySelectorAll(
            ".actions button,.handtools button,nav button",
          ),
        )
          .filter((el) => {
            const { left, top, width, height } = bounds(el);
            return !el.contains(
              document.elementFromPoint(left + width / 2, top + height / 2),
            );
          })
          .map((el) => el.dataset.action);
        const bad = cards.filter((el) => {
          const paper = bounds(el.querySelector(".stock"));
          const { width: w, height: h, left: x, top: y } = bounds(el);
          const mark = bounds(
            el.querySelector(".corner small") ||
              el.querySelector(".corner svg") ||
              el.querySelector(".corner"),
          );
          return (
            w < 15 ||
            h < 25 ||
            paper.left < -1 ||
            paper.bottom > innerHeight + 1 ||
            paper.right > innerWidth + 1 ||
            x < 0 ||
            y + h > innerHeight + 1 ||
            x + w > innerWidth + 1 ||
            !el.contains(
              document.elementFromPoint(
                mark.x + mark.width * 0.5,
                mark.bottom - 1,
              ),
            )
          );
        });
        return {
          n: cards.length,
          blocked,
          hidden: bad.map((el) => el.ariaLabel),
          cw: bounds(cards[0]).width,
          corner: bounds(cards[0].querySelector(".corner")).width,
          overflow: document.querySelector("nav").scrollWidth - innerWidth,
        };
      });
      console.log(width, stats);
      await capture(p, "w" + width);
      assert.equal(stats.n, 27);
      assert.deepEqual(stats.blocked, []);
      assert.deepEqual(stats.hidden, []);
      assert.ok(stats.overflow <= 1);
      if (![1440, 844, 667].includes(width)) continue;
      const item = p.locator(".row:first-child button"),
        a = await item.nth(0).boundingBox(),
        b = await item.nth(3).boundingBox();
      const y = a.y + 12;
      if (width > 1000) {
        await p.mouse.move(a.x + 8, y);
        await p.mouse.down();
        await p.mouse.move(b.x + 8, y, { steps: 8 });
        await p.mouse.up();
      } else {
        const client = await p.context().newCDPSession(p);
        await client.send("Emulation.setTouchEmulationEnabled", {
          enabled: true,
        });
        const touch = (type, x) =>
          client.send("Input.dispatchTouchEvent", {
            type,
            touchPoints: x ? [{ x, y }] : [],
          });
        await touch("touchStart", a.x + 8);
        await touch("touchMove", b.x + 8);
        await touch("touchEnd");
        await client.send("Emulation.setTouchEmulationEnabled", {
          enabled: false,
        });
        await client.detach();
      }
      await p.waitForTimeout(200);
      await capture(p, "swipe" + width);
      assert.equal(await p.locator(".hand .up").count(), 4);
      await clear();
    }
    await p.click(action("pass"));
    await p.waitForSelector(".south:not(.turn)");
    for (let i = 0; i < 2; i++) {
      const next = await current();
      await next.click(action("pass"));
      await next.waitForSelector(".south:not(.turn)");
    }
    await lead.waitForSelector(".south.turn");
    assert.equal(await lead.locator(".playzone .played").count(), 0);
    await lead.click("#room " + action("settings"));
    await lead.selectOption('[data-pref="seconds"]', "0");
    for (const [k, v] of Object.entries({
      pitch: 50,
      yaw: 15,
      distance: 195,
      lens: 53,
    })) {
      await lead.locator('[data-pref="' + k + '"]').fill(String(v));
    }
    await capture(lead, "angle");
    await lead.click(action("resetCamera"));
    assert.equal(await lead.locator('[data-pref="yaw"]').inputValue(), "0");

    await lead.selectOption('[data-pref="motion"]', "false");
    await lead.click(action("close"));
    assert.ok(await lead.locator(".south time").isHidden());
    const beforeRows = await lead.locator(".row").count();
    await lead.click(action("rows"));
    assert.equal(await lead.locator(".row").count(), 3 - beforeRows);
    await lead.click(action("chat"));
    await lead.fill("#msg", "开场");
    await lead.click(action("send"));
    await lead.locator("#log").getByText(/开场/).waitFor();
    await lead.click(action("close"));
    const credits = await lead.request.get(base + "/art/credits.html");
    assert.ok(credits.ok());
    console.log(
      "OK: ten viewports, card edges, hover, buttons, mouse, touch, passing, next lead, settings, chat, credits",
    );
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
