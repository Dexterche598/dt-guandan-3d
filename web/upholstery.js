import * as T from "./three-module.js";

// A curved wing chair in local coordinates. The same upholstery, studs
// and piping are shared by all three seats.
export function chair(hide, wood, brass, small) {
  const group = new T.Group();
  function part(geometry, material, x = 0, y = 0, z = 0) {
    const obj = new T.Mesh(geometry, material);
    obj.position.set(x, y, z);
    group.add(obj);
    return obj;
  }
  const leather = hide.clone();
  leather.color.set(0x743b26);
  leather.roughness = 0.42;
  leather.vertexColors = true;
  const across = small ? 64 : 112,
    up = small ? 54 : 92;
  const pad = new T.PlaneGeometry(1, 1, across, up);
  const pos = pad.attributes.position,
    colors = [];
  // Pressed diamond seams with a rolled perimeter and deeper button wells.
  function profile(x, y) {
    const left = 1 - Math.abs(x),
      edge = Math.min(left, 1 - Math.abs(y));
    const a = Math.sin(Math.PI * (x * 2.45 + y * 2.3));
    const b = Math.sin(Math.PI * (x * 2.45 - y * 2.3));
    const puff = Math.pow(Math.abs(a * b), 0.44);
    const pull = Math.exp(-5 * (a * a + b * b));
    const rim = Math.exp(-((edge - 0.065) ** 2) / 0.003);
    return {
      x: x * 0.366 * (1 - 0.083 * y ** 6),
      y: 0.101 + y * 0.317 - 0.042 * x * x,
      z:
        0.015 +
        0.118 * x * x +
        0.016 * puff -
        0.028 * pull +
        0.017 * rim -
        0.045 * Math.exp(-edge * 57),
      light: 0.56 + 0.44 * puff - 0.32 * pull + 0.22 * rim,
    };
  }
  for (let i = 0; i < pos.count; i++) {
    const v = profile(2 * pos.getX(i), 2 * pos.getY(i));
    pos.setXYZ(i, v.x, v.y, v.z);
    colors.push(v.light, v.light, v.light);
  }
  pad.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  pad.computeVertexNormals();
  part(pad, leather);
  const piping = [],
    buttons = [];
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 36; j++) {
      const t = j / 18 - 1,
        x = [t, 1, -t, -1][i],
        y = [-1, t, 1, -t][i];
      const p = profile(x * 0.982, y * 0.982);
      piping.push(new T.Vector3(p.x, p.y, p.z + 0.018));
      if (i !== 0 && j % 2 === 0)
        buttons.push(new T.Vector3(p.x, p.y, p.z + 0.03));
    }
  const path = new T.CatmullRomCurve3(piping, true);
  part(new T.TubeGeometry(path, 132, 0.014, 8, true), hide);
  const studs = new T.InstancedMesh(
    new T.SphereGeometry(0.005, 8, 6),
    brass,
    buttons.length,
  );
  const m = new T.Matrix4();
  buttons.forEach((v, i) =>
    studs.setMatrixAt(i, m.makeTranslation(v.x, v.y, v.z)),
  );
  group.add(studs);
  const studs2 = [];
  for (let i = -4; i <= 4; i++)
    for (let j = -4; j <= 4; j++) {
      if ((i + j) % 2 !== 0) continue;
      const v = profile(i / 4.9, j / 4.6);
      studs2.push(v);
    }
  const tuft = new T.InstancedMesh(
    new T.SphereGeometry(0.009, 10, 6),
    hide,
    studs2.length,
  );
  studs2.forEach((v, i) =>
    tuft.setMatrixAt(i, m.makeTranslation(v.x, v.y, v.z + 0.009)),
  );
  group.add(tuft);
  const back = new T.BoxGeometry(0.693, 0.588, 0.084, 32, 12, 1);
  const p = back.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / 0.3465,
      y = p.getY(i) / 0.294;
    p.setXYZ(
      i,
      p.getX(i) * (1 - 0.07 * y ** 6),
      p.getY(i) - 0.042 * x * x,
      p.getZ(i) + 0.118 * x * x,
    );
  }
  back.computeVertexNormals();
  part(back, hide, 0, 0.1, -0.04);
  // Rounded, boxed upholstery with a small depression under the sitter.
  function cushion(power, sag) {
    const shell = new T.SphereGeometry(1, 40, 24);
    const xyz = shell.attributes.position;
    const soften = (x) => Math.sign(x) * Math.pow(Math.abs(x), power);
    for (let i = 0; i < xyz.count; i++) {
      const x = soften(xyz.getX(i)),
        z = soften(xyz.getZ(i)),
        y = soften(xyz.getY(i));
      xyz.setXYZ(
        i,
        x,
        y - Math.max(0, y) * sag * Math.exp(-3 * (x * x + z * z)),
        z,
      );
    }
    shell.computeVertexNormals();
    return shell;
  }
  const pillow = cushion(0.57, 0);
  const seatHide = leather.clone();
  seatHide.vertexColors = false;
  part(cushion(0.46, 0.17), seatHide, 0, -0.208, 0.282).scale.set(
    0.369,
    0.093,
    0.308,
  );
  part(pillow, wood, 0, -0.305, 0.28).scale.set(0.36, 0.045, 0.304);
  const leg = new T.LatheGeometry(
    [
      [0.022, -0.666],
      [0.026, -0.653],
      [0.026, -0.635],
      [0.021, -0.628],
      [0.026, -0.49],
      [0.031, -0.456],
      [0.044, -0.431],
      [0.045, -0.404],
      [0.038, -0.397],
      [0.039, -0.38],
      [0.048, -0.371],
      [0.048, -0.308],
    ].map(([x, y]) => new T.Vector2(x, y)),
    16,
  );
  const cap = new T.CylinderGeometry(0.027, 0.025, 0.022, 16);
  for (const side of [-1, 1]) {
    part(pillow, hide, side * 0.348, -0.075, 0.278).scale.set(
      0.076,
      0.179,
      0.282,
    );
    part(pillow, hide, side * 0.35, 0.027, 0.283).scale.set(0.081, 0.07, 0.286);
    for (const d of [0.074, 0.487]) {
      part(leg, wood, side * 0.27, 0, d);
      part(cap, brass, side * 0.27, -0.655, d);
    }
  }
  return group;
}
