import * as T from "./three-module.js";

// Existing world units were chosen for the camera and card scale. Keep the
// authoring file metric and adapt once, before reading world-space anchors.
export const walnut = { url: "/art/walnut.glb", metresPerUnit: 0.7 };

// Batch only stationary, opaque, non-instanced meshes. Never combine anchors,
// card actors, lamp sprites, racks, or geometry with different shadow flags.
function batch(nodes, parent, merge) {
  const groups = new Map();
  parent.updateWorldMatrix(true, true);
  const inverse = parent.matrixWorld.clone().invert();
  for (const root of nodes)
    root.traverse((o) => {
      if (
        !o.isMesh ||
        o.isInstancedMesh ||
        o.material.transparent ||
        Array.isArray(o.material)
      )
        return;
      const key = [
        o.material.uuid,
        o.receiveShadow,
        o.castShadow,
        !!o.geometry.index,
        ...Object.keys(o.geometry.attributes).sort(),
      ].join("/");
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(o);
    });
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const geometry = merge(
      list.map((o) =>
        o.geometry
          .clone()
          .applyMatrix4(
            new T.Matrix4().multiplyMatrices(inverse, o.matrixWorld),
          ),
      ),
    );
    if (!geometry) continue;
    const mesh = new T.Mesh(geometry, list[0].material);
    mesh.castShadow = list[0].castShadow;
    mesh.receiveShadow = list[0].receiveShadow;
    parent.add(mesh);
    for (const o of list) {
      o.removeFromParent();
      o.geometry.dispose();
    }
  }
}

export async function loadFurniture(config = walnut) {
  const { GLTFLoader } = await import("./gltf-loader.js");
  const { mergeGeometries } = await import("./geometry-utils.js");
  const { scene } = await new GLTFLoader().loadAsync(config.url);
  function required(name) {
    const node = scene.getObjectByName(name);
    if (!node) throw Error("Missing furniture node " + name);
    return node;
  }
  const center = required("TableCenter");
  const unit = 1 / config.metresPerUnit;
  const root = new T.Group();
  root.add(scene);
  root.scale.setScalar(unit);
  root.quaternion.copy(center.getWorldQuaternion(new T.Quaternion())).invert();
  root.position.copy(center.getWorldPosition(new T.Vector3())).negate();
  root.updateMatrixWorld(true);

  function anchor(name) {
    const node = required(name);
    const pos = node.getWorldPosition(new T.Vector3());
    const q = node.getWorldQuaternion(new T.Quaternion());
    const forward = new T.Vector3(0, 0, 1).applyQuaternion(q);
    return { pos, yaw: Math.atan2(forward.x, forward.z) };
  }
  const four = (name) =>
    Array.from({ length: 4 }, (_, i) => anchor(name + "_" + i));
  const camera = anchor("Camera_Default");
  camera.fov = required("Camera_Default").userData.fov;
  const radius = center.userData.radius * unit;
  if (!(radius > 0 && camera.pos.y > 0 && camera.fov > 0 && camera.fov < 100))
    throw Error("Invalid furniture dimensions");

  let felt;
  const rack = required("CardRack");
  rack.removeFromParent();
  rack.castShadow = rack.receiveShadow = true;
  scene.traverse((o) => {
    if (!o.isMesh) return;
    const m = o.material;
    if (m.name === "Baize") felt = m;
    o.receiveShadow = true;
    for (const map of [m.map, m.normalMap, m.roughnessMap])
      if (map) map.anisotropy = 4;
  });
  if (!felt?.map || !rack.isMesh) throw Error("Incomplete furniture");
  batch([scene], root, mergeGeometries);
  return {
    batchRoom: (nodes, world) => batch(nodes, world, mergeGeometries),
    root,
    radius,
    unit,
    camera,
    felt,
    light: anchor("Light_Main"),
    seats: four("Seat"),
    hands: four("HandAnchor"),
    plays: four("PlayArea"),
    racks: Array.from({ length: 4 }, () => {
      const copy = rack.clone();
      copy.visible = false;
      return copy;
    }),
  };
}
