const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch({ channel: "msedge" });
  try {
    const p = await b.newPage({ viewport: { width: 1440, height: 810 } });
    const errors = [];
    const square = !!process.env.DT_SQUARE;
    const fallback = !!process.env.DT_FALLBACK;
    if (fallback)
      await p.route("**/*.glb", (route) =>
        route.fulfill({ body: "corrupt glb" }),
      );
    const ready = () =>
      p.waitForSelector(
        'body.spatial #table[data-furniture="' +
          (fallback ? "fallback" : square ? "square" : "walnut") +
          '"][data-salon="' +
          (fallback ? "fallback" : "ready") +
          '"]',
      );
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(Error(m.text()));
    });
    await p.addInitScript(() => {
      sessionStorage.dtMetrics = "1";
      window.frames3D = [];
      window.addEventListener(
        "tableframe",
        (e) => window.frames3D.push(e.detail),
        true,
      );
    });
    let socket, fixture;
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
        socket = ws;
        fixture = r;
        ws.send(JSON.stringify(r));
      }),
    );
    await p.goto(process.env.DT_URL || "http://127.0.0.1:8788");
    if (square) {
      await p.waitForSelector('#table[data-furniture="' + (fallback ? "fallback" : "walnut") + '"]');
      await p.click("#create");
      await p.click("#room [data-action=settings]");
      await p.selectOption('[data-pref="shape"]', "square");
      await ready();
      await p.click("[data-action=close]");
    }
    await ready();
    if (!square && process.env.DT_SHOTS) {
      await p.waitForTimeout(900);
      await p.screenshot({ path: process.env.DT_SHOTS + "/lobby.png" });
    }
    if (!square) await p.click("#create");
    await ready();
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
    await ready();
    await p.waitForTimeout(650);
    for (const [width, height] of [
      [1920, 1080],
      [2560, 1440],
      [1366, 768],
      [1280, 720],
      [844, 390],
      [390, 844],
      [568, 320],
      [1440, 810],
    ]) {
      await p.setViewportSize({ width, height });
      await p.waitForTimeout(350);
      if (process.env.DT_SHOTS && [390, 844, 1920].includes(width))
        await snap("w" + width);
      const rows = await p
        .locator(".hand .row")
        .evaluateAll((rows) => rows.map((row) => row.children.length));
      if (rows.join() !== "14,13") throw Error("Layout " + rows);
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
    await p.click("[data-action=clear]");
    const original = fixture.game.hand;
    for (const count of [20, 16, 10, 5, 1, 27]) {
      fixture.game.hand = original.slice(0, count);
      fixture.v++;
      socket.send(JSON.stringify(fixture));
      await p.waitForFunction(
        (n) => document.querySelectorAll(".hand [data-card]").length === n,
        count,
      );
      await p.waitForTimeout(250);
      const first = p.locator(".hand [data-card]").first();
      const r = await first.boundingBox();
      await p.mouse.click(r.x + 14, r.y + 20);
      if ((await first.getAttribute("aria-pressed")) !== "true")
        throw Error("Partial " + count);
      await p.click("[data-action=clear]");
    }
    await p.click("#room [data-action=settings]");
    await p.click("[data-action=resetCamera]");
    await p.click("[data-action=close]");
    await p.setViewportSize({ width: 1920, height: 1080 });
    await p.waitForTimeout(500);
    await p.mouse.move(700, 430);
    await p.mouse.down();
    await p.evaluate(() => (window.frames3D = []));
    await p.mouse.move(1000, 490, { steps: 60 });
    await p.mouse.up();
    await p.waitForTimeout(200);
    console.log(
      "orbit",
      await p.evaluate(() => {
        const frames = window.frames3D,
          n = frames.length;
        const ms = (frames.at(-1).time - frames[0].time) / (n - 1);
        const gl = document.querySelector("#table").getContext("webgl2");
        const gpu = gl.getExtension("WEBGL_debug_renderer_info");
        return {
          n,
          ms,
          fps: 1000 / ms,
          gpu: gpu && gl.getParameter(gpu.UNMASKED_RENDERER_WEBGL),
          calls: Math.max(...frames.map((f) => f.calls)),
          tris: Math.max(...frames.map((f) => f.triangles)),
          load: performance
            .getEntriesByType("resource")
            .filter((e) => e.name.endsWith(".glb"))
            .map((e) => [new URL(e.name).pathname, e.duration]),
        };
      }),
    );
    await p.click("#room [data-action=settings]");
    await p.click("[data-action=resetCamera]");
    for (const q of ["0", "2", "1"]) {
      await p.selectOption('[data-pref="quality"]', q);
      await p.waitForTimeout(350);
      const pixels = await p
        .locator("#table")
        .evaluate((c) => c.width * c.height);
      if ((q === "0") !== pixels < 1600000) throw Error("Quality " + q);
      if (q === "0") {
        await p.click("[data-action=close]");
        await snap("economy");
        await p.click("#room [data-action=settings]");
      }
    }
    await p.click("[data-action=close]");
    // WebGL restoration should keep the current deal and the same physical cards.
    await p.evaluate(() => {
      const gl = document.querySelector("#table").getContext("webgl2");
      window.loss = gl.getExtension("WEBGL_lose_context");
      window.loss.loseContext();
    });
    await p.waitForSelector("body:not(.spatial) .hand");
    await p.waitForSelector('#loading:has-text("三维画面中断")');
    await p.waitForTimeout(250);
    await p.evaluate(() => window.loss.restoreContext());
    await p.waitForSelector("#loading:empty", { state: "attached" });
    await ready();
    await p.waitForTimeout(450);
    if ((await p.locator(".hand [data-card]").count()) !== 27)
      throw Error("Restoration");
    if (errors.length) throw errors[0];
    console.log("OK", fallback ? "fallback" : "GLB", "hands, cameras, orbit");
  } finally {
    await b.close();
  }
})();
