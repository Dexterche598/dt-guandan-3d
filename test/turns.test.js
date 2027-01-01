import test from "node:test";
import assert from "node:assert/strict";
import { rank, power, shapes } from "../src/cards.ts";
import { start, play, giveBack, prepareTribute } from "../src/game.ts";
import {
  create,
  project,
  processMessage,
  botSeat,
  botStep,
  turnKey,
} from "../src/room.ts";
import { arrange } from "../web/strategy.js";
const ids = Array.from({ length: 4 }, (_, i) => String(i).repeat(32));
const online = new Set(ids);
function room(hand) {
  const r = create();
  r.seats = ids.map((id, i) => ({ id, name: "玩家" + i, ready: false }));
  r.g = { ...start(0), turn: 0, hands: [[53, 32], hand, [8], [12]] };
  play(r.g, 0, [53]);
  return r;
}
test("sequences follow the declared run and preserve wild IDs", () => {
  for (const [input, label, expected] of [
    [[37, 33, 87, 43, 97, 36], "三连对 10-J-Q", [33, 87, 37, 36, 43, 97]],
    [[1, 33, 87, 43, 97, 36], "三连对 10-J-Q", [33, 87, 36, 1, 43, 97]],
    [[4, 0, 49, 5, 48, 2], "三连对 A-2-3", [49, 48, 0, 2, 4, 5]],
    [[48, 45, 40, 44, 49, 42], "三连对 Q-K-A", [40, 42, 45, 44, 48, 49]],
  ]) {
    const g = start(0);
    g.turn = 0;
    g.hands[0] = input;
    play(g, 0, input, label);
    assert.deepEqual(g.last.cards, expected);
  }
});
test("both sides sorted after single and double returns, including reconnect", () => {
  for (const order of [
    [0, 1, 2, 3],
    [0, 2, 1, 3],
  ]) {
    const r = room([4]);
    const g = (r.g = start(3));
    g.hands = [
      [48, 16, 4],
      [52, 40, 8],
      [49, 24, 5],
      [53, 13, 12, 44],
    ];
    const before = g.hands.flat().sort();
    prepareTribute(g, order);
    assert.equal(g.tribute.length, order[1] === 1 ? 1 : 2);
    for (const t of g.tribute) giveBack(g, t.to, t.to === 0 ? 4 : 5);
    assert.deepEqual(g.hands.flat().sort(), before);
    for (const id of ids) {
      const { hand } = project(structuredClone(r), id, online).game;
      const powers = hand.map((c) => power(rank(c), g.level));
      assert.deepEqual(
        powers,
        powers.slice().sort((a, b) => b - a),
      );
      assert.deepEqual(
        arrange(hand, g.level)
          .flatMap((p) => p.cards)
          .sort(),
        hand.slice().sort(),
      );
    }
  }
});
test("forced passes stop at a new lead and respect all bomb types", () => {
  for (const hand of [
    [4, 5, 6, 7],
    [4, 8, 12, 16, 20],
    [4, 5, 1, 55],
    [4, 8, 12, 16, 1],
    [52, 106, 53, 107],
  ]) {
    const r = room(hand);
    if (hand.includes(53))
      r.g.last = { seat: 0, cards: [48], shape: shapes([48], 0)[0] };
    assert.equal(botSeat(r, online), -1);
  }
  let r = room([4]);
  for (let i = 1; i < 4; i++) {
    assert.equal(project(r, ids[0], online).game.autoPass, true);
    assert.equal(botSeat(r, online), i);
    r = botStep(r, online);
  }
  assert.equal(r.g.turn, 0);
  assert.equal(botSeat(r, online), -1);
});
test("rename, chat and reconnect preserve turn identity", () => {
  let r = room([4]);
  const key = turnKey(r);
  const send = (m) => processMessage(r, ids[1], { v: r.v, ...m }, online).draft;
  assert.throws(() => send({ t: "rename", name: " " }));
  r = send({ t: "rename", name: " 阿青 ", index: 0 });
  r = send({ t: "chat", text: "来了" });
  r = processMessage(
    r,
    undefined,
    { t: "join", id: ids[1], name: "旧名" },
    online,
  ).draft;
  assert.equal(project(r, ids[0], online).players[1].name, "阿青");
  assert.equal(r.chat.at(-1), "阿青 · 来了");
  assert.equal(turnKey(r), key);
  assert.notEqual(turnKey(send({ t: "pass" })), key);
});
