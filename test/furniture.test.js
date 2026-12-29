import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { GLTFLoader } from "../web/gltf-loader.js";
import { sheet } from "../web/paper.js";
import { Box3, Group, Texture } from "../web/three-module.js";
import { mergeGeometries } from "../web/geometry-utils.js";
import { prepareSalon, walnut } from "../web/furniture.js";

const bytes = readFileSync(new URL("../web" + walnut.url, import.meta.url));
const glb = JSON.parse(bytes.toString("utf8", 20, 20 + bytes.readUInt32LE(12)));

test("two-deck case sits on its base, with three batches and dual UVs", async () => {
  const file = readFileSync(new URL("../web" + walnut.case, import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(
    file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength),
    "",
  );
  const anchor = scene.getObjectByName("CaseFoot");
  assert.equal(anchor.userData.capacity, 2);
  const bounds = new Box3().setFromObject(anchor);
  assert.ok(Math.abs(bounds.min.y) < 1e-5);
  assert.ok(Math.abs(bounds.max.x - bounds.min.x - 0.148) < 1e-5);
  let draws = 0,
    triangles = 0;
  anchor.traverse((o) => {
    if (!o.isMesh) return;
    draws++;
    assert.ok(o.geometry.attributes.uv1);
    triangles += o.geometry.index.count / 3;
  });
  assert.equal(draws, 3);
  assert.ok(triangles < 4000);
});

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

test("Salon survives GLTFLoader, shares PBR and keeps metric positions after batching", async () => {
  const file = readFileSync(new URL("../web" + walnut.salon, import.meta.url));
  assert.ok(file.length + bytes.length < 50 * 1024 * 1024);
  const { scene } = await new GLTFLoader().parseAsync(
    file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength),
    "",
  );
  let triangles = 0;
  scene.traverse((o) => {
    if (!o.isMesh) return;
    for (const key of ["position", "normal", "uv", "uv1", "color"])
      assert.ok(o.geometry.attributes[key], o.name + " " + key);
    triangles += o.geometry.index.count / 3;
  });
  assert.ok(triangles > 0 && triangles < 60000);
  const seat = new Box3().setFromObject(scene.getObjectByName("Seat_pad"));
  assert.ok(seat.max.y > 0.44 && seat.max.y < 0.49);
  const surfaces = {
    Hide: { normalMap: new Texture(), roughnessMap: new Texture() },
    Walnut: { map: new Texture() },
  };
  const unit = 1 / walnut.metresPerUnit;
  const { chair, lamp, feet, coffee } = prepareSalon(
    scene,
    mergeGeometries,
    surfaces,
    unit,
  );
  const bounds = new Box3().setFromObject(chair);
  assert.ok(Math.abs(bounds.min.y) < 1e-5);
  assert.ok(bounds.max.y > 1.08 * unit && bounds.max.y < 1.18 * unit);
  const set = new Box3().setFromObject(coffee);
  assert.ok(Math.abs(set.min.y - coffee.position.y) < 1e-5);
  assert.ok(Math.abs(set.max.y - set.min.y - 0.084 * unit) < 1e-5);
  assert.equal(feet.length, 4);
  assert.equal(
    new Set(feet.map((v) => [v.x.toFixed(2), v.z.toFixed(2)].join())).size,
    4,
  );
  assert.equal(chair.children.length, 4);
  const copy = chair.clone();
  for (const [i, m] of chair.children.entries()) {
    assert.equal(m.geometry, copy.children[i].geometry);
    assert.equal(m.material, copy.children[i].material);
    if (["Cordovan", "Oxblood"].includes(m.material.name)) {
      assert.equal(m.material.normalMap, surfaces.Hide.normalMap);
      assert.equal(m.material.roughnessMap, surfaces.Hide.roughnessMap);
    }
    if (m.material.name === "Carved walnut")
      assert.equal(m.material.map, surfaces.Walnut.map);
  }
  assert.ok(lamp.children.some((o) => o.material.emissive.getHex() !== 0));
  assert.throws(
    () => prepareSalon(new Group(), mergeGeometries, surfaces, unit),
    /Missing salon/,
  );
});
