import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { GLTFLoader } from "../web/gltf-loader.js";
import { sheet } from "../web/paper.js";
import { walnut } from "../web/furniture.js";

const bytes = readFileSync(new URL("../web" + walnut.url, import.meta.url));
const glb = JSON.parse(bytes.toString("utf8", 20, 20 + bytes.readUInt32LE(12)));

test("GLB is self-contained with metric anchors, dual UVs and PBR surfaces", () => {
  assert.equal(typeof GLTFLoader, "function");
  assert.equal(bytes.toString("ascii", 0, 4), "glTF");
  assert.equal(bytes.readUInt32LE(4), 2);
  assert.equal(bytes.readUInt32LE(8), bytes.length);
  assert.ok(bytes.length < 50 * 1024 * 1024);
  assert.ok(glb.buffers.every((b) => !b.uri));
  assert.ok(
    glb.images.every((image) => !image.uri && image.bufferView != null),
  );
  for (const name of ["Walnut", "Hide", "Baize"]) {
    const mat = glb.materials.find((m) => m.name === name);
    assert.ok(mat.normalTexture);
    assert.ok(mat.pbrMetallicRoughness.metallicRoughnessTexture);
    assert.ok(mat.pbrMetallicRoughness.baseColorTexture);
    if (name === "Baize") {
      const [r, g, b] = mat.pbrMetallicRoughness.baseColorFactor;
      assert.ok(g > r && g > b);
    }
  }
  const node = (name) => {
    const hits = glb.nodes.filter((n) => n.name === name);
    assert.equal(hits.length, 1, name);
    return hits[0];
  };
  const center = node("TableCenter");
  assert.ok(Math.abs(center.translation[1] - 0.76) < 1e-5);
  const radius = center.extras.radius;
  assert.ok(node("Light_Main").translation[1] > center.translation[1]);
  assert.ok(node("Camera_Default").translation[2] > radius);
  assert.ok(node("CardRack").mesh != null);
  for (let i = 0; i < 4; i++) {
    const [x, , z] = node("Seat_" + i).translation;
    assert.ok([z, x, -z, -x][i] > radius);
    for (const prefix of ["HandAnchor_", "PlayArea_"]) {
      const [u, h, v] = node(prefix + i).translation;
      assert.ok(Math.hypot(u, v) < radius);
      assert.equal(h, center.translation[1]);
    }
  }
  let tris = 0;
  for (const mesh of glb.meshes)
    for (const primitive of mesh.primitives) {
      for (const attr of ["POSITION", "NORMAL", "TEXCOORD_0", "TEXCOORD_1"])
        assert.ok(attr in primitive.attributes, mesh.name + " " + attr);
      tris += glb.accessors[primitive.indices].count / 3;
    }
  assert.ok(tris > 0 && tris < 200000);
});

test("One card draw retains front, back and edge through bending", () => {
  for (const bend of [0.014, 0.94]) {
    const g = sheet(bend);
    const tags = g.attributes.surface.array;
    assert.equal(g.groups.length, 0);
    assert.equal(tags.length, g.attributes.position.count);
    assert.deepEqual([...new Set(tags)], [0, 1, 2]);
    const ids = g.index.array;
    for (let i = 0; i < ids.length; i += 3) {
      assert.equal(tags[ids[i]], tags[ids[i + 1]]);
      assert.equal(tags[ids[i]], tags[ids[i + 2]]);
    }
  }
});
