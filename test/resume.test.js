import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtemp, rm, rmdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { server } from "../src/local.js";

test(
  "Local SQLite restores the seat and hand across a restart and a duplicate connection",
  { timeout: 15000 },
  async (t) => {
    const dir = await mkdtemp(join(tmpdir(), "guandan-resume-"));
    const file = join(dir, "table.sqlite");
    const sockets = new Set();
    let http, base;
    async function start() {
      http = server(file).listen(0, "127.0.0.1");
      await once(http, "listening");
      base = "http://127.0.0.1:" + http.address().port;
    }
    async function stop() {
      await Promise.all(
        [...sockets].map(async (ws) => {
          if (ws.readyState === WebSocket.CLOSED) return;
          const closed = once(ws, "close");
          ws.close();
          await closed;
        }),
      );
      sockets.clear();
      if (http?.listening) await new Promise((resolve) => http.close(resolve));
    }
    t.after(async () => {
      await stop();
      await rm(file, { force: true });
      await rmdir(dir);
    });
    await start();
    const k = await (
      await fetch(base + "/api/create", { method: "POST" })
    ).text();
    async function joinSeat(index) {
      const ws = new WebSocket(base.replace("http", "ws") + "/ws/" + k);
      sockets.add(ws);
      await once(ws, "open");
      const pending = [];
      const inbox = [];
      ws.onmessage = (e) => {
        const data = JSON.parse(e.data);
        if (pending.length) pending.shift()(data);
        else inbox.push(data);
      };
      async function until(check) {
        for (;;) {
          const r = inbox.length
            ? inbox.shift()
            : await new Promise((resolve) => pending.push(resolve));
          assert.ok(!r.error, r.error);
          if (check(r)) return r;
        }
      }
      ws.send(
        JSON.stringify({
          t: "join",
          id: String(index).padStart(32, "0"),
          name: "Seat" + index,
        }),
      );
      const first = await until((r) => r.me === index);
      return { ws, until, first };
    }
    const players = [];
    for (let i = 0; i < 4; i++) players.push(await joinSeat(i));
    for (const [i, p] of players.entries()) {
      p.ws.send(JSON.stringify({ t: "ready", v: 4 + i }));
      await p.until((r) => r.v === 5 + i);
    }
    const before = await players[0].until((r) => r.game);
    assert.equal(before.game.hand.length, 27);
    assert.deepEqual(before.game.remaining, [null, null, null, null]);
    const old = once(players[0].ws, "close");
    const replacement = await joinSeat(0);
    assert.equal((await old)[0].code, 4001);
    assert.deepEqual(replacement.first.game, before.game);
    await stop();
    await start();
    const restored = await joinSeat(0);
    assert.equal(restored.first.v, before.v);
    assert.deepEqual(restored.first.game, before.game);
    assert.equal(restored.first.players.filter((p) => p.online).length, 1);
  },
);
