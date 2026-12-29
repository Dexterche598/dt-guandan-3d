// Optional Playwright smoke test, runs against either local adapter.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
async function main() {
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  try {
    const base = process.env.DT_URL || "http://127.0.0.1:8788";
    const pages = [],
      errors = [];
    let url = base;
    for (let i = 0; i < 5; i++) {
      const p = await browser.newPage({
        viewport:
          i % 2 ? { width: 844, height: 390 } : { width: 1280, height: 800 },
      });
      p.on("pageerror", (e) => errors.push(e.message));
      p.setDefaultTimeout(6500);
      await p.goto(url);
      await p.fill(i ? "#joinName" : "#nickname", "测试" + i);
      await p.click(i === 0 ? "#create" : i === 4 ? "#watch" : "#enter");
      await p.waitForSelector("#room nav");
      url = p.url();
      pages.push(p);
    }
    for (const [index, p] of pages.slice(0, 4).entries()) {
      // Allow each independent socket to receive the preceding player's
      // ready event and the spectator join before sending a versioned action.
      await p
        .locator(".wait p")
        .filter({ hasText: index + " / 4 已准备 · 1 人观战" })
        .waitFor();
      await p.click('[data-action="ready"]');
      await p
        .locator('[data-action="ready"]:has-text("取消准备"), .hand')
        .first()
        .waitFor();
    }
    for (const p of pages.slice(0, 4)) {
      await p.waitForSelector(".hand");
      await p.waitForSelector("body.spatial #table");
      assert.equal(await p.locator(".hand button").count(), 27);
    }
    const observer = pages[4];
    assert.equal(await observer.locator(".hand").count(), 0);
    const p =
      pages[
        (
          await Promise.all(
            pages.map((x) => x.locator('[data-action="play"]').count()),
          )
        ).indexOf(1)
      ];
    const handIds = () =>
      p
        .locator(".hand [data-card]")
        .evaluateAll((cards) => cards.map((card) => card.dataset.card));
    const ids = await handIds();
    const before = await p.locator(".hand").innerText();
    await p.reload();
    await p.waitForSelector(".hand");
    assert.equal(await p.locator(".hand").innerText(), before);
    assert.deepEqual(await handIds(), ids);
    await p
      .locator(".hand button")
      .first()
      .click({ position: { x: 9, y: 12 } });
    await p.click('[data-action="play"]');
    await observer.getByText(/单张/).first().waitFor();
    // The observer and player receive independent WebSocket updates.
    await p.locator(".playzone .played").waitFor();
    assert.equal(await p.locator(".hand button").count(), 26);
    assert.deepEqual(await handIds(), ids.slice(1));
    assert.deepEqual(errors, []);
    console.log(
      "OK 5 browser contexts: create, invite, ready, observe, reload, play",
    );
  } finally {
    await browser.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
