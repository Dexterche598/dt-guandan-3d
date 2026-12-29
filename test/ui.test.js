import { test } from "node:test";
import assert from "node:assert/strict";

import { Card } from "../web/kit.js";
import { hints } from "../web/hints.js";
import { shapes, deal, rank } from "../src/cards.ts";
test("All physical cards retain their IDs, accessible names and suit-only artwork", () => {
  const names = new Set();
  for (let id = 0; id < 108; id++) {
    const card = Card(id, 0, { hand: true });
    assert.ok(card.includes('data-card="' + id + '"'));
    assert.ok(!card.includes("<img"));
    assert.equal(card.includes("J<br>O<br>K<br>E<br>R"), rank(id) > 12);
    const label = card.match(/aria-label="([^"]+)"/)[1];
    assert.equal(
      label,
      Card((id + 54) % 108, 0, { hand: true }).match(/aria-label="([^"]+)"/)[1],
    );
    names.add(label);
  }
  assert.equal(names.size, 54);
});
test("Each number card has the correct pip count and two printed indices", () => {
  for (let id = 0; id < 108; id++) {
    const r = rank(id);
    const card = Card(id, 0);
    assert.equal(card.match(/class="corner[ "]/g)?.length, 2);
    if (r < 9) assert.equal(card.match(/<i /g)?.length, r + 2);
    if (r === 12) assert.ok(card.includes('class="ace"'));
  }
});
test("Hints are playable against the authoritative evaluator and use owned cards", () => {
  for (let level = 0; level < 13; level++) {
    const [hand, opponent] = deal(level);
    const lead = hints({ hand, level });
    assert.ok(lead.length);
    for (const cards of lead) {
      assert.ok(cards.every((c) => hand.includes(c)));
      assert.equal(cards.length, new Set(cards).size);
      const shape = shapes(cards, level)[0];
      assert.ok(shape);
    }
    for (const play of lead.slice(-4)) {
      const shape = shapes(play, level)[0];
      for (const cs of hints({ hand: opponent, level, last: { shape } })) {
        assert.ok(shapes(cs, level, shape).length);
        assert.ok(cs.every((c) => opponent.includes(c)));
      }
    }
  }
});
test("Hints include a wild straight flush, a four of a kind and four jokers", () => {
  const cards = hints({
    hand: [4, 8, 12, 16, 1, 20, 21, 22, 23, 52, 53, 106, 107],
    level: 0,
  });
  const kinds = new Set(
    cards.flatMap((cs) => shapes(cs, 0).map((s) => s.kind)),
  );
  for (const k of ["天王", "同花顺", "炸弹"]) assert.ok(kinds.has(k));
});
