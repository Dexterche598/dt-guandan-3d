import test from "node:test";
import assert from "node:assert/strict";
import { Mesh, Scene, Vector3 } from "../web/three-module.js";
import { contactShadows, sheet } from "../web/paper.js";

test("Card skins and bevel form one closed sheet at rest and at full curl", () => {
  for (const bend of [0.014, 0.86, 0.94, 1.03]) {
    const g = sheet(bend);
    for (const pos of [
      g.attributes.position,
      ...(g.morphAttributes.position ?? []),
    ]) {
      // UV seams duplicate the vertices. Weld by exact position before
      // checking each triangle has an oppositely wound neighbour per edge.
      const keys = Array.from({ length: pos.count }, (_, i) =>
        new Vector3().fromBufferAttribute(pos, i).toArray().join(","),
      );
      const edges = new Set();
      const ids = g.index.array;
      for (let i = 0; i < ids.length; i += 3) {
        for (let j = 0; j < 3; j++) {
          const a = keys[ids[i + j]],
            b = keys[ids[i + ((j + 1) % 3)]];
          assert.notEqual(a, b);
          const edge = a + "/" + b;
          assert.ok(!edges.has(edge));
          edges.add(edge);
        }
      }
      for (const edge of edges) {
        const [a, b] = edge.split("/");
        assert.ok(edges.has(b + "/" + a));
      }
    }
  }
});

test("Contact strip follows a lifted corner and ignores hidden or removed cards", () => {
  const scene = new Scene(),
    g = sheet(0.94);
  const update = contactShadows(scene, g, 27);
  const [shadow] = scene.children;
  const mesh = new Mesh(g);
  scene.add(mesh);
  const actors = new Map([["hand53", { mesh }]]);
  mesh.position.set(20, -10, 30);
  mesh.rotation.x = -0.2;
  mesh.scale.setScalar(180);
  mesh.morphTargetInfluences[0] = 0.72;
  update(actors);
  const outline = g.userData.outline;
  assert.equal(shadow.geometry.drawRange.count, outline.length * 6);
  assert.equal(shadow.material.depthWrite, false);
  for (const [i, { vertex }] of outline.entries()) {
    const rim = mesh
      .getVertexPosition(vertex, new Vector3())
      .applyMatrix4(mesh.matrix);
    const inner = new Vector3().fromBufferAttribute(
      shadow.geometry.attributes.position,
      2 * i,
    );
    assert.ok(inner.distanceTo(rim) < 0.0001);
  }
  mesh.visible = false;
  update(actors);
  assert.equal(shadow.visible, false);
  mesh.visible = true;
  mesh.removeFromParent();
  update(actors);
  assert.equal(shadow.geometry.drawRange.count, 0);
});
