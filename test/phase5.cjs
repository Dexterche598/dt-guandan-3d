// Run against a local Vite build. No room credentials or external services.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({ channel: "msedge" });
  try {
    const p = await browser.newPage({ viewport: { width: 1440, height: 810 } });
    p.setDefaultTimeout(15000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    const shot = async (name) => {
      if (process.env.DT_SHOTS)
        await p.screenshot({
          path: process.env.DT_SHOTS + "/" + name + ".png",
        });
    };
    const base = process.env.DT_URL || "http://127.0.0.1:8788";
    const names = ["南星", "西风", "北辰", "南山"];
    const game = {
      turn: 0,
      level: 0,
      hand: Array.from({ length: 27 }, (_, i) => i),
      allowed: [],
      remaining: [null, null, null, null],
      passes: [],
      order: [],
      tribute: [],
      note: "",
    };
    const state = {
      v: 1,
      me: 0,
      host: 0,
      mode: "match",
      score: { levels: [0, 2], fails: [0, 0] },
      players: names.map((name) => ({ name, online: true })),
      viewers: [],
      chat: [],
      history: [],
      game,
    };
    let socket,
      paused = false;
    const returned = Promise.withResolvers(),
      rejoined = Promise.withResolvers();
    const update = () => {
      state.v++;
      socket.send(JSON.stringify(state));
    };
    await p.route("**/api/create", (r) => r.fulfill({ body: "123456" }));
    await p.routeWebSocket("**/ws/*", (ws) =>
      ws.onMessage((data) => {
        const msg = JSON.parse(data);
        if (msg.t === "join") {
          socket = ws;
          if (!paused) ws.send(JSON.stringify(state));
          else rejoined.resolve(true);
        }
        if (msg.t === "return") returned.resolve(msg.card);
      }),
    );
    const stages = ["walnut", "salon", "case"];
    const gates = stages.map(() => Promise.withResolvers());
    await p.route("**/*.glb", async (r) => {
      const i = stages.findIndex((s) =>
        r
          .request()
          .url()
          .endsWith(s + ".glb"),
      );
      await gates[i].promise;
      if (i === 2) await r.fulfill({ body: "broken" });
      else await r.continue();
    });
    await p.addInitScript(() => {
      window.sounds = 0;
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args) {
        window.sounds++;
        return start.apply(this, args);
      };
    });
    await p.goto(base);
    for (const [i, gate] of gates.entries()) {
      await p.waitForSelector('#loading:has-text("' + (i + 1) + ' / 3")');
      if (i === 1) await shot("loading");
      gate.resolve();
    }
    await p.waitForSelector('#loading:has-text("牌盒未载入")');
    await p.unroute("**/*.glb");
    await p.click("#create");
    await p.waitForSelector(".hand");
    await p.click("#room [data-action=settings]");
    for (const [width, height] of [
      [1440, 810],
      [390, 844],
      [568, 320],
    ]) {
      await p.setViewportSize({ width, height });
      assert.ok(
        await p.evaluate(() => {
          const box = document.querySelector("#panel"),
            grid = document.querySelector(".settingsGrid");
          return (
            box.scrollWidth <= box.clientWidth &&
            [...grid.querySelectorAll("p")].every(
              (el) =>
                el.getBoundingClientRect().bottom <=
                grid.querySelector(".settingsActions").getBoundingClientRect()
                  .top,
            )
          );
        }),
      );
      if (width === 390) await shot("portrait-settings");
    }
    await p.setViewportSize({ width: 1440, height: 810 });
    await p.selectOption("[data-pref=sound]", "true");
    await p.selectOption("[data-pref=spatial]", "false");
    await p.waitForSelector("#loading:empty", { state: "attached" });
    await p.selectOption("[data-pref=spatial]", "true");
    await p.waitForSelector("#table[data-case=ready]");
    await p.click("[data-action=close]");
    const card = p.locator(".hand [data-card='4']");
    await card.press("Space");
    paused = true;
    await socket.close({ code: 1001 });
    await p.waitForSelector("#room.offline");
    assert.ok(await p.isDisabled("[data-action=play]"));
    await p.waitForSelector('#loading:has-text("正在重连")');
    await p.waitForFunction(() => window.sounds >= 2);
    assert.ok(await Promise.race([rejoined.promise, p.waitForTimeout(4000)]));
    await shot("offline");
    paused = false;
    socket.send(JSON.stringify(state));
    await p.waitForSelector("#room:not(.offline)");
    assert.equal(await card.getAttribute("aria-pressed"), "true");
    await card.press("Space");
    game.tribute = [
      { from: 3, to: 0, give: 50, back: null },
      { from: 1, to: 2, give: 52, back: 10 },
    ];
    game.allowed = [4];
    update();
    await p.waitForSelector("[data-action=return]");
    assert.ok(await p.isDisabled("[data-action=return]"));
    await card.press("Space");
    await p.waitForSelector("#loading:empty", { state: "attached" });
    await shot("tribute");
    await p.click("[data-action=return]");
    assert.equal(
      await Promise.race([returned.promise, p.waitForTimeout(3000)]),
      4,
    );
    game.turn = -1;
    game.allowed = [];
    game.order = [0, 2, 1, 3];
    state.history.push({ names, order: game.order, step: 3, level: 0 });
    state.score.levels[0] = 3;
    update();
    await p.waitForSelector(".finish");
    await p.waitForTimeout(600);
    assert.equal(
      await p.locator(".finish").textContent(),
      "南星 → 北辰 → 西风 → 南山",
    );
    assert.match(await p.locator(".wait h2").textContent(), /下副打 5/);
    await shot("finish");
    state.me = -1;
    game.turn = 1;
    game.tribute = [];
    game.order = [];
    game.hand = [];
    update();
    await p.waitForSelector(".east.turn");
    assert.equal(await p.locator(".hand,.actions").count(), 0);
    assert.equal(
      await p.locator(".info").filter({ hasText: "10+ 张" }).count(),
      4,
    );
    assert.deepEqual(errors, []);
    console.log(
      "OK delayed GLBs, case fallback, settings layout, reconnect, tribute, settlement, spectator",
    );
  } finally {
    await browser.close();
  }
})();
