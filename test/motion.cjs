const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const output = process.env.DT_SHOTS;
const baseline = process.env.DT_BASELINE;
const base = process.env.DT_URL || "http://127.0.0.1:8788";
(async () => {
  const browser = await chromium.launch({ channel: "msedge" });
  try {
    const p = await browser.newPage({ viewport: { width: 1440, height: 810 } });
    p.setDefaultTimeout(12000);
    const errors = [];
    p.on("pageerror", (e) => {
      console.log(e.message);
      errors.push(e.message);
    });
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    // Probe the local renderer only in this test. Never ship private pose logs.
    await p.route("**/table.js", async (r) => {
      const response = await r.fetch();
      const body = (await response.text()).replace(
        "background.draw(tour.active);",
        `
        window.track.push({time:now, cards:[...actors].map(([id,a])=>[
          id,...a.mesh.position.toArray(),a.flip && !a.resting ? a.begin : null,
          a.resting,a.mesh.visible,a.mesh.scale.x
        ])});
        background.draw(tour.active);`,
      );
      await r.fulfill({ response, body });
    });
    await p.addInitScript(() => {
      window.track = [];
    });
    const hand = [
      53, 52, 1, 48, 50, 47, 46, 41, 40, 39, 38, 34, 33, 29, 28, 26, 25, 22, 23,
      20, 17, 16, 15, 14, 10, 7, 4,
    ];
    const state = {
      v: 1,
      me: 0,
      host: 0,
      mode: "match",
      level: 0,
      players: ["南星", "西风", "北辰", "南山"].map((name) => ({
        name,
        online: true,
      })),
      viewers: [],
      history: [],
      chat: [],
      score: { levels: [0, 2], fails: [0, 0] },
    };
    let socket;
    await p.route("**/api/create", (r) => r.fulfill({ body: "123456" }));
    await p.routeWebSocket("**/ws/*", (ws) =>
      ws.onMessage(() => {
        socket = ws;
        ws.send(JSON.stringify(state));
      }),
    );
    const send = () => {
      state.v++;
      socket.send(JSON.stringify(state));
    };
    await p.goto(base);
    await p.waitForSelector('#table[data-salon="ready"]');
    await p.click("#create");
    await p.waitForSelector(".wait");
    await p.waitForTimeout(450);
    const report = {};
    async function capture(name, action, ms, shotAt) {
      await p.evaluate(() => {
        window.track = [];
      });
      await action();
      if (output && shotAt) {
        await p.waitForTimeout(shotAt);
        await p.screenshot({ path: path.join(output, name + ".png") });
      }
      await p.waitForTimeout(ms);
      const frames = await p.evaluate(() => window.track);
      const first = frames.find((f) =>
        f.cards.some((c) => c[0].startsWith("hand")),
      );
      assert.ok(first, name);
      const cards = first.cards.filter((c) => c[0].startsWith("hand"));
      const start = first.time;
      const last = frames.at(-1);
      const starts = cards.map((c) => c[4]).filter((x) => x != null);
      report[name] = {
        frames: frames.length,
        ms: Math.round(last.time - start),
        cards: cards.length,
        flips: starts.length,
        offset: starts.map((x) => Math.round(x - starts[0])),
        backs: last.cards.filter((c) => c[0].startsWith("seat")).length,
        moving: Math.max(
          ...frames.map((frame) => frame.cards.filter((c) => !c[5]).length),
        ),
        path: frames
          .filter((f) => f.time >= start)
          .map((f) => [
            Math.round(f.time - start),
            ...f.cards
              .find((c) =>
                name === "socket" || name === "still"
                  ? c[0] === "hand52"
                  : c[0] === "hand53" || c[0] === "last53",
              )
              .slice(1, 4)
              .map((v) => +v.toFixed(4)),
          ]),
      };
      console.log(name, JSON.stringify({ ...report[name], path: undefined }));
      assert.ok(
        last.cards.every((c) => c[5]),
        name + " unfinished",
      );
      return report[name];
    }
    state.game = {
      hand,
      note: "第一副",
      level: 0,
      turn: 0,
      allowed: [],
      order: [],
      passes: [],
      tribute: [],
      remaining: [null, null, null, null],
      last: null,
    };
    const deal = await capture("deal", send, 1100, 215);
    assert.equal(deal.backs, 9);
    assert.equal(deal.cards, 27);
    if (!baseline)
      assert.deepEqual(
        deal.offset,
        hand.map((_, i) => 16 * i),
      );
    assert.equal(
      await p.locator(".player .info").filter({ hasText: "10+ 张" }).count(),
      3,
    );
    const press = () => p.locator('[data-card="53"]').press("Space");
    await capture("select", press, 400);
    await capture("cancel", press, 400);
    const sort = await capture(
      "sort",
      () => p.click('[data-action="smart"]'),
      450,
      65,
    );
    assert.equal(sort.flips, 0);
    await press();
    await p.waitForTimeout(300);
    state.game.hand = hand.slice(1);
    state.game.turn = 1;
    state.game.last = {
      cards: [53],
      seat: 0,
      shape: { kind: "单张", label: "单张 大王", tier: 0, value: 15 },
    };
    await capture("play", send, 550, 90);
    const restore = await capture(
      "rejoin",
      async () => {
        await p.reload();
        if (await p.locator("#panel[open]").count())
          await p.click("[data-action=enter]");
        await p.waitForSelector(".hand");
        await p.waitForSelector('#table[data-salon="ready"]');
      },
      1050,
    );
    if (!baseline) assert.equal(restore.moving, 0);
    // Also reconnect the socket without reloading the document, missing one move.
    const previous = socket;
    state.v++;
    state.game.turn = 2;
    state.game.last = { ...state.game.last, seat: 1, cards: [107] };
    const resumed = await capture(
      "socket",
      async () => {
        previous.close({ code: 1001 });
        await p.waitForSelector(".north.turn");
      },
      450,
    );
    assert.notEqual(socket, previous);
    assert.equal(resumed.backs, 9);
    assert.equal(resumed.flips, 0);
    if (!baseline) assert.equal(resumed.moving, 0);
    await p.click("#room [data-action=settings]");
    await p.selectOption("[data-pref=motion]", "false");
    await p.click("[data-action=close]");
    const still = await capture(
      "still",
      () => p.locator(".hand button").first().press("Space"),
      250,
    );
    assert.equal(still.moving, 0);
    state.game.remaining[1] = 10;
    send();
    await p
      .getByText(/等待 · 10 张/)
      .first()
      .waitFor();
    assert.equal(
      await p.locator(".player .info").filter({ hasText: "10+ 张" }).count(),
      2,
    );
    assert.deepEqual(errors, []);
    if (output)
      fs.writeFileSync(
        path.join(output, "motion.json"),
        JSON.stringify(report),
      );
  } finally {
    await browser.close();
  }
})();
