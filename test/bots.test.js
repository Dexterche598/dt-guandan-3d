import { test } from "node:test";
import assert from "node:assert/strict";
import { deal, shapes } from "../src/cards.ts";
import { arrange, chooseMove, chooseReturn } from "../web/strategy.js";
import {
  create,
  processMessage,
  project,
  botSeat,
  botStep,
} from "../src/room.ts";
const host = "a".repeat(32),
  friend = "b".repeat(32);
const ids = new Set([host, friend]);
const send = (room, id, t, data = {}) =>
  processMessage(room, id, { v: room.v, t, ...data }, ids).draft;
const join = (r, id) => send(r, undefined, "join", { id, name: "牌友" });
const fill = (r) => send(r, host, "bots", { op: "fill" });
test("11–27 cards yield identical projections for opponents and spectators", () => {
  const room = send(fill(join(create(), host)), host, "ready");
  const original = room.g.hands[1];
  const view = () => [host, friend].map((id) => project(room, id, ids));
  const reference = structuredClone(view());
  assert.equal(reference[1].game.hand.length, 0);
  assert.equal(reference[0].game.remaining[1], null);
  for (let count = 26; count > 10; count--) {
    room.g.hands[1] = original.slice(0, count);
    assert.deepEqual(view(), reference);
  }
  room.g.hands[1] = original.slice(0, 10);
  for (const value of view()) assert.equal(value.game.remaining[1], 10);
});
test("Room owner controls only empty or bot seats between deals", () => {
  let r = join(join(create(), host), friend);
  assert.throws(() => send(r, friend, "bots", { op: "fill" }));
  assert.throws(() => send(r, host, "bots", { op: "remove", index: 1 }));
  assert.throws(() => send(r, host, "bots", { op: "add", index: 0 }));
  assert.throws(() => send(r, host, "bots", { op: "add", index: 4 }));
  r = fill(r);
  assert.throws(() => join(r, "bot:2"));
  const view = project(r, friend, ids);
  assert.equal(
    view.players.filter((p) => p.bot && p.online && p.ready).length,
    2,
  );
  assert.ok(view.players.every((p) => !("id" in p)));
  r = send(r, host, "bots", { op: "remove", index: 3 });
  assert.equal(r.seats[3], null);
  r = send(r, host, "bots", { op: "add", index: 3 });
  r = send(r, host, "leave");
  assert.equal(project(r, friend, ids).host, 1);
  r = send(r, friend, "leave");
  assert.ok(r.seats.every((p) => !p));
});
test("Smart groups preserve all physical cards, legal shapes and a natural bomb", () => {
  const fixture = [0, 1, 2, 3, 4, 8, 12, 16, 20, 52, 53, 106, 107];
  const labels = arrange(fixture, 10).map((g) => g.label);
  assert.ok(labels.includes("四大天王"));
  assert.ok(labels.includes("4炸 2"));
  assert.ok(labels.some((l) => l.startsWith("同花顺")));
  for (let level = 0; level < 13; level++)
    for (const hand of deal(level)) {
      const before = hand.slice();
      const groups = arrange(hand, level);
      assert.deepEqual(hand, before);
      assert.deepEqual(groups.flatMap((g) => g.cards).sort(), before.sort());
      for (const g of groups)
        if (g.label !== "散牌")
          assert.ok(shapes(g.cards, level).some((s) => s.label === g.label));
    }
});
test("Bots respect a partner lead, finish when possible and protect flexible cards on return", () => {
  const last = { seat: 2, shape: shapes([4], 0)[0] };
  assert.equal(chooseMove([8, 12], 0, last, 0, [2, null, 4, 5]), undefined);
  assert.deepEqual(chooseMove([8], 0, last, 0, [1, null, 4, 5]).cards, [8]);
  assert.equal(chooseReturn([1, 4, 5, 12], 0, [1, 4, 5, 12]), 12);
});
test("Bot difficulty is host-controlled, visible and compatible with old rooms", () => {
  let r = join(join(create(), host), friend);
  assert.equal(project(r, friend, ids).difficulty, "normal");
  const change = { op: "difficulty", difficulty: "hard" };
  assert.throws(() => send(r, friend, "bots", change));
  assert.throws(() =>
    send(r, host, "bots", { ...change, difficulty: "unknown" }),
  );
  r = fill(r);
  r = send(r, friend, "ready");
  r = send(r, host, "bots", change);
  assert.equal(project(r, friend, ids).difficulty, "hard");
  assert.deepEqual(
    r.seats.map((p) => p.ready),
    [false, false, true, true],
  );
  r = send(send(r, host, "ready"), friend, "ready");
  assert.throws(() => send(r, host, "bots", { ...change, difficulty: "easy" }));
});
test("On the same hand easy leads low, normal plays a full house and hard feeds a partner", () => {
  const pick = (d) =>
    chooseMove(
      [4, 5, 12, 13, 14, 24, 28, 48, 52],
      0,
      undefined,
      0,
      [9, null, 1, 7],
      d,
    );
  assert.deepEqual(pick("easy").cards, [4]);
  assert.equal(pick("normal").shape.kind, "三带二");
  assert.deepEqual(pick("hard").cards, [24]);
});
for (const difficulty of ["easy", "normal", "hard"])
  test(
    "Automatic turns pause offline, resume and handle tribute over 30 deals: " +
      difficulty,
    () => {
      let r = fill(join(create(), host));
      r = send(r, host, "bots", { op: "difficulty", difficulty });
      r = send(r, host, "config", { mode: "match", level: 0 });
      for (let n = 0; n < 30; n++) {
        r = send(r, host, "ready");
        assert.ok(r.g.turn >= 0);
        assert.throws(() => send(r, host, "bots", { op: "remove", index: 1 }));
        let count = 0;
        while (r.g.turn >= 0) {
          assert.ok(++count < 450);
          const view = project(r, host, ids).game;
          assert.equal(project(r, friend, ids).game.hand.length, 0);
          if (botSeat(r, ids) >= 0) {
            assert.equal(botStep(r, new Set([friend])), undefined);
            const next = botStep(r, ids);
            assert.equal(next.v, r.v + 1);
            r = next;
          } else if (view.allowed.length) {
            r = send(r, host, "return", { card: view.allowed[0] });
          } else {
            assert.equal(view.turn, 0);
            const move = chooseMove(
              view.hand,
              view.level,
              view.last,
              0,
              view.remaining,
            );
            r = move
              ? send(r, host, "play", {
                  cards: move.cards,
                  label: move.shape.label,
                })
              : send(r, host, "pass");
          }
        }
        assert.equal(r.history.length, n + 1);
        assert.equal(r.history.at(-1).order.length, 4);
        assert.equal(r.seats.filter((p) => p.bot && p.ready).length, 3);
      }
    },
  );
