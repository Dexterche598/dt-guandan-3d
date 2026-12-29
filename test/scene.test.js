import test from "node:test";
import assert from "node:assert/strict";
import { sceneHost } from "../src/scene.ts";
import { release } from "../web/release.js";

test("a stale table import cannot mount over a newer scene", async () => {
  const imports = [];
  let creates = 0,
    disposals = 0,
    scene;
  const host = sceneHost(
    () => new Promise((resolve) => imports.push(resolve)),
    (value) => (scene = value),
    assert.fail,
  );
  const first = host.mount();
  await host.mount();
  host.unload();
  const second = host.mount();
  const create = () => ({ id: ++creates, dispose: () => disposals++ });
  imports[1](create);
  await second;
  imports[0](create);
  await first;
  assert.equal(creates, 1);
  assert.equal(scene.id, 1);
  host.unload();
  host.unload();
  assert.equal(disposals, 1);
  assert.equal(scene, undefined);
});
test("a failed mount releases the table and can retry", async () => {
  let fail = true,
    errors = 0,
    released = 0,
    current;
  const host = sceneHost(
    async () => () => ({
      dispose() {
        released++;
      },
    }),
    (value) => {
      current = value;
      if (value && fail) throw Error("layout");
    },
    () => errors++,
  );
  await host.mount();
  assert.equal(errors, 1);
  assert.equal(released, 1);
  assert.equal(current, undefined);
  fail = false;
  await host.mount();
  assert.ok(current);
});
test("shared materials, maps, image bitmaps and instancing buffers are released once", () => {
  const log = [];
  const item = (name) => ({
    dispose() {
      log.push(name);
    },
  });
  const map = {
    ...item("map"),
    isTexture: true,
    image: {
      close() {
        log.push("close");
      },
    },
  };
  const material = { ...item("mat"), isMaterial: true, map, normalMap: map };
  const mesh = {
    ...item("instance"),
    isInstancedMesh: true,
    material: [material, material],
    geometry: item("geo"),
  };
  release(
    {
      traverse(fn) {
        fn(mesh);
        fn(mesh);
      },
    },
    material,
    map,
  );
  assert.deepEqual(log.sort(), ["close", "geo", "instance", "map", "mat"]);
});
