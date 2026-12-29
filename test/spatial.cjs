const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch({ channel: "msedge" });
  try {
    const p = await b.newPage({ viewport: { width: 1440, height: 810 } });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e));
    await p.route("**/api/create", (route) =>
      route.fulfill({ body: "123456" }),
    );
    await p.routeWebSocket("**/ws/*", (ws) =>
      ws.onMessage(() => {
        const hand = [
          53, 52, 1, 48, 50, 47, 46, 41, 40, 39, 38, 34, 33, 29, 28, 26, 25, 22,
          23, 20, 17, 16, 15, 14, 10, 7, 4,
        ];
        const r = {
          v: 1,
          me: 0,
          host: 0,
          mode: "match",
          players: ["南星", "西风", "北辰", "南山"].map((name) => ({
            name,
            online: true,
          })),
          viewers: [],
          history: [],
          chat: [],
          score: { levels: [0, 2], fails: [0, 0] },
          game: {
            hand,
            level: 0,
            turn: 0,
            allowed: [],
            order: [],
            passes: [],
            tribute: [],
            remaining: [null, null, null, null],
            last: {
              cards: [24, 27],
              seat: 3,
              shape: { kind: "对子", label: "对子 8", tier: 0, value: 6 },
            },
          },
        };
        ws.send(JSON.stringify(r));
      }),
    );
    await p.goto(process.env.DT_URL || "http://127.0.0.1:8788");
    await p.click("#create");
    await p.waitForSelector("body.spatial #table");
    const snap = async (n) => {
      await p.waitForTimeout(1100);
      if (process.env.DT_SHOTS)
        await p.screenshot({ path: process.env.DT_SHOTS + "/" + n + ".png" });
    };
    await snap("four");
    await p.evaluate(() => {
      localStorage.dtPrefs = JSON.stringify({
        ...JSON.parse(localStorage.dtPrefs),
        motion: false,
      });
    });
    await p.reload();
    await p.waitForSelector("body.spatial #table");
    await p.waitForTimeout(650);
    for (const [width, height] of [
      [390, 844],
      [568, 320],
      [1440, 810],
    ]) {
      await p.setViewportSize({ width, height });
      await p.waitForTimeout(350);
      const nodes = p.locator(".hand [data-card]");
      for (let i = 0; i < 27; i++) {
        const el = nodes.nth(i),
          r = await el.boundingBox();
        await p.mouse.click(
          r.x + Math.min(r.width / 2, height * 0.028),
          r.y + Math.min(r.height * 0.26, height * 0.035),
        );
        if ((await el.getAttribute("aria-pressed")) !== "true")
          throw Error("Hit " + width + " #" + i);
      }
      await p.click("[data-action=clear]");
      await p.mouse.move(0, 0);
      console.log("27 hits", width);
    }

    await p.locator(".hand button").nth(3).press("Space");
    await p.locator(".hand button").nth(4).press("Space");
    await snap("raised");
    if (await p.locator("[data-action=play]").isDisabled())
      throw Error("Pair was not selected");

    for (const [n, values] of [
      ["low", [22, -22, 180, 48]],
      ["high", [64, 30, 235, 64]],
      ["near", [45, 13, 148, 38]],
    ]) {
      await p.click("#room [data-action=settings]");
      for (const [i, val] of values.entries())
        await p.locator("input[type=range]").nth(i).fill(String(val));
      await p.click("[data-action=close]");
      await snap(n);
    }
    if (errors.length) throw errors[0];
  } finally {
    await b.close();
  }
})();
