import { test } from "node:test";
import assert from "node:assert/strict";
import { preferences, choice } from "../web/preferences.js";
import { seatInfo } from "../web/hud-model.js";
import { feedback } from "../web/feedback.js";

test("preferences recover from corruption and only restore supported typed values", () => {
  const defaults = preferences("{", true);
  assert.equal(defaults.shape, "round");
  assert.equal(preferences('{"shape":"square"}').shape, "square");
  assert.equal(preferences('{"shape":"invalid"}').shape, "round");
  assert.equal(defaults.motion, false);
  assert.equal(defaults.sound, false);
  const pref = preferences(
    JSON.stringify({
      rows: 2,
      quality: 10,
      theme: -1,
      seconds: 45,
      motion: "false",
      spatial: 0,
      sound: true,
      smart: "yes",
      pitch: 91,
      yaw: -99,
      distance: 150.15,
      lens: "55",
      id: "private",
    }),
  );
  assert.deepEqual(pref, {
    ...defaults,
    rows: "2",
    sound: true,
    pitch: 64,
    yaw: -32,
    distance: 150.2,
  });
  assert.equal(choice("seconds", "0"), 0);
  assert.equal(choice("spatial", "false"), false);
});
test("seats mask high counts including spectator views and show the return turn", () => {
  const state = {
    players: Array(4).fill({ online: true }),
    me: 0,
    game: {
      turn: 0,
      tribute: [{ to: 2, back: null }],
      hand: Array(27),
      order: [],
      passes: [],
      remaining: [null, 10, 11, null],
    },
  };
  assert.match(seatInfo(state, 0).status, /27 张/);
  assert.match(seatInfo(state, 1).status, /10 张/);
  assert.match(seatInfo(state, 2).status, /还贡中 · 10\+ 张/);
  assert.equal(seatInfo(state, 3).backs, 3);
  state.me = -1;
  assert.match(seatInfo(state, 0).status, /10\+ 张/);
  assert.equal(seatInfo(state, 0).backs, 3);
});
test("context loss takes priority over outstanding assets, unload resets warnings", () => {
  let label, step;
  const report = feedback((m, n) => {
    label = m;
    step = n;
  });
  report("walnut");
  assert.equal(step, 1);
  report("lost");
  report("ready");
  assert.match(label, /中断/);
  report("restored");
  assert.equal(label, "");
  report("caseFailed");
  assert.match(label, /未载入/);
  report("");
  assert.equal(label, "");
});
