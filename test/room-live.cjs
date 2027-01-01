// Real local WS adapter with deterministic endgame, no application database.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { DatabaseSync } = require("node:sqlite");
const { once } = require("node:events");
const { join } = require("node:path");
const { tmpdir } = require("node:os");
const { randomUUID } = require("node:crypto");
const { unlinkSync } = require("node:fs");
(async () => {
  const { server } = await import("../src/local.js");
  const { create } = await import("../src/room.ts");
  const { start } = await import("../src/game.ts");
  const file = join(tmpdir(), randomUUID() + ".sqlite");
  const http = server(file, { client: !!process.env.DT_CLIENT }).listen(
    0,
    "127.0.0.1",
  );
  await once(http, "listening");
  const db = new DatabaseSync(file);
  const r = create();
  r.seats = [0, 1, 2, 3].map((i) => ({
    id: String(i).repeat(32),
    name: "牌友" + i,
    ready: false,
  }));
  r.g = { ...start(0), turn: 0, hands: [[53, 35], [4], [8], [12]] };
  db.prepare("INSERT INTO rooms VALUES(?,?,?)").run(
    "123456",
    JSON.stringify(r),
    Date.now(),
  );
  db.close();
  const b = await chromium.launch({ channel: "msedge" });
  try {
    const p = await b.newPage({ viewport: { width: 1440, height: 810 } });
    p.setDefaultTimeout(12000);
    const errors = [],
      states = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    p.on("websocket", (ws) =>
      ws.on("framereceived", ({ payload }) => {
        const s = JSON.parse(payload);
        if (s.error) errors.push(s.error);
        if (s.game && states.at(-1)?.turn !== s.game.turn)
          states.push({
            turn: s.game.turn,
            forced: s.game.autoPass,
            time: Date.now(),
          });
      }),
    );
    await p.addInitScript(() => (localStorage["dt:123456"] = "0".repeat(32)));
    if (process.env.DT_FLAT)
      await p.addInitScript(
        () => (localStorage.dtPrefs = JSON.stringify({ spatial: false })),
      );
    await p.goto("http://127.0.0.1:" + http.address().port + "/?room=123456");
    const click = (a) => p.click('[data-action="' + a + '"]');
    await p.waitForSelector(".hand");
    await p.click("#room [data-action=settings]");
    await p.fill("#roomName", "南星");
    await click("rename");
    await p.locator(".south b").filter({ hasText: "南星" }).waitFor();
    await p.reload();
    await p.locator(".south b").filter({ hasText: "南星" }).waitFor();
    await p.waitForSelector(
      process.env.DT_FLAT ? "body:not(.spatial) .hand" : "body.spatial #table",
    );
    await p.waitForTimeout(1400);
    await click("chat");
    await p.fill("#msg", "这把我先走啦");
    await click("send");
    await click("close");
    const chat = p.locator(".floatingChat");
    await chat.waitFor();
    assert.equal(await chat.innerText(), "南星 · 这把我先走啦");
    assert.equal(
      await chat.evaluate((el) => getComputedStyle(el).pointerEvents),
      "none",
    );
    const box = await p.locator('.hand [data-card="53"]').boundingBox();
    await p.mouse.click(box.x + 14, box.y + 20);
    await click("play");
    await p.locator(".turn").filter({ hasText: "要不起" }).waitFor();
    await p.waitForTimeout(1450);
    if (process.env.DT_SHOTS)
      await p.screenshot({
        path:
          process.env.DT_SHOTS +
          (process.env.DT_FLAT ? "/flat.png" : "/live.png"),
      });
    await p.waitForSelector(".south.turn");
    assert.deepEqual(
      states.map((s) => s.turn),
      [0, 1, 2, 3, 0],
    );
    for (let i = 1; i <= 3; i++) {
      assert.equal(states[i].forced, true);
      const delta = states[i + 1].time - states[i].time;
      console.log("seat", i, delta, "ms");
      assert.ok(delta >= 900 && delta < 1800);
    }
    await p.reload();
    await p.waitForSelector(".hand");
    assert.equal(await chat.count(), 0);
    assert.deepEqual(errors, []);
    console.log("OK rename, reconnect, chat and delayed passes");
  } finally {
    await b.close();
    http.close();
    await once(http, "close");
    unlinkSync(file);
  }
})();
