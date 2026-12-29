import { test } from "node:test";
import assert from "node:assert/strict";
import { createLobby, views } from "../client/store.ts";

test("lobby gates preview until loaded and resets on unload", () => {
  const { controls, store, show } = createLobby(0);
  const updates = [];
  const disconnect = controls.onView((v) => updates.push(v));
  show("room");
  controls.busy(true);
  controls.enable(true);
  show("seat");
  assert.deepEqual(updates, []);
  controls.busy(false);
  for (const key of Object.keys(views)) show(key);
  show("side");
  controls.theme(3);
  controls.enable(false);
  assert.deepEqual(updates, ["room", "seat", "lamp", "side", "side", null]);
  assert.deepEqual(store.getState(), {
    theme: 3,
    available: false,
    joining: false,
    view: null,
    revision: 6,
  });
  disconnect();
  controls.enable(true);
  show("lamp");
  assert.equal(updates.length, 6);
});

test("preview stores stay independent, serializable and free of room data", () => {
  const a = createLobby(1),
    b = createLobby(2);
  a.controls.enable(true);
  a.show("room");
  a.controls.theme(3);
  const state = a.store.getState();
  assert.deepEqual(JSON.parse(JSON.stringify(state)), state);
  assert.deepEqual(b.store.getState(), {
    theme: 2,
    available: false,
    joining: false,
    view: null,
    revision: 0,
  });
});
