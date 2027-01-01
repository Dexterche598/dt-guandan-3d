const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch({ channel: "msedge" });
  try {
    const p = await b.newPage({ viewport: { width: 1440, height: 810 } });
    const errors = [];

    const { start, play } = await import("../src/game.ts");
    const g = start(0);
    const cards = [37, 33, 87, 42, 96, 36];
    g.turn = 3;
    g.hands = [[34], [4], [8], [...cards, 12]];
    play(g, 3, cards);
    require("node:assert/strict").deepEqual(
      g.last.cards,
      [33, 87, 37, 36, 42, 96],
    );
    const { create, project } = await import("../src/room.ts");
    const r = create();
    r.seats = ["南星", "西风", "北辰", "南山"].map((name, i) => ({
      name,
      id: String(i),
      ready: false,
    }));
    r.g = g;
    const fixture = project(r, "0", new Set(["0", "1", "2", "3"]));
    p.on("pageerror", (e) => errors.push(e));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(Error(m.text()));
    });
    await p.route("**/api/create", (route) =>
      route.fulfill({ body: "123456" }),
    );
    await p.routeWebSocket("**/ws/*", (ws) =>
      ws.onMessage(() => ws.send(JSON.stringify(fixture))),
    );
    await p.goto(process.env.DT_URL || "http://127.0.0.1:8788");
    await p.waitForSelector(
      '#table[data-furniture="walnut"][data-salon="ready"]',
    );
    await p.click("#create");
    await p.waitForSelector(".hand [data-card]");
    const snap = async (n) => {
      await p.waitForTimeout(1200);
      if (process.env.DT_SHOTS)
        await p.screenshot({ path: process.env.DT_SHOTS + "/" + n + ".png" });
    };
    await snap("single");
    await p.setViewportSize({ width: 844, height: 390 });
    await snap("phone");
    if (errors.length) throw errors[0];
  } finally {
    await b.close();
  }
})();
