import * as T from "./three-module.js";
import { painted } from "./paper.js";

export function seeded() {
  let s = 2973;
  return () => ((s = Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
}

// Original landscape on a linen ground. Reuse the silhouette in the lake.
function landscape(c, w, h) {
  const rand = seeded();
  const sky = c.createLinearGradient(0, 0, 0, h);
  for (const [k, v] of [
    [0, "#414b53"],
    [0.34, "#b48561"],
    [0.56, "#ffca75"],
    [0.67, "#b68b59"],
    [1, "#384c49"],
  ])
    sky.addColorStop(k, v);
  c.fillStyle = sky;
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 1800; i++) {
    const x = rand() * w,
      y = rand() * h * 0.5;
    c.fillStyle = rand() < 0.46 ? "#f4c48c19" : "#48404c0d";
    c.fillRect(x, y, rand() * 115, rand() * 5);
  }
  const sun = c.createRadialGradient(
    0.63 * w,
    0.46 * h,
    2,
    0.63 * w,
    0.46 * h,
    w * 0.21,
  );
  sun.addColorStop(0, "#fff4c4");
  sun.addColorStop(0.12, "#ffd99a");
  sun.addColorStop(1, "#f6954200");
  c.fillStyle = sun;
  c.fillRect(0, 0, w, h);
  const base = h * 0.61;
  ["#9b7760", "#735950", "#4d4641", "#333836", "#192721"].forEach(
    (color, j) => {
      c.fillStyle = color;
      let k = 0;
      for (let x = 0; x < w; x++) {
        const u = x / w;
        k = k * 0.97 + rand() * 3 - 1.5;
        const a = Math.max(0, Math.abs(u - 0.63) * 0.62 - 0.017 * j);
        const top =
          base -
          h *
            (0.32 - j * 0.059) *
            (a * 2.7 +
              0.2 +
              0.19 * Math.sin(u * 14 + j * 2) +
              0.05 * Math.cos(u * 49 + j)) +
          k;
        c.fillRect(x, top, 1, base - top);
        if (j > 1 && rand() < 0.13 && a > 0.02) {
          const length = (8 + rand() * 82) * a * 2;
          for (let b = 0; b < length; b++) {
            const half = rand() * b * 0.24;
            c.fillRect(x - half, top - length + b, 1 + half * 2, 2);
          }
        }
      }
    },
  );
  for (let y = 1; y < h - base; y++) {
    c.globalAlpha = 0.48 + rand() * 0.26;
    c.drawImage(
      c.canvas,
      0,
      base - y * 0.84,
      w,
      1,
      (rand() - 0.5) * y * 0.14,
      base + y,
      w,
      1,
    );
    c.fillStyle = "#efbb7860";
    c.fillRect(rand() * w, base + y, rand() * 170, 1);
  }
  c.globalAlpha = 1;
  for (let i = 0; i < 5; i++) {
    const x = (0.315 + rand() * 0.4) * w,
      y = base + 17 + rand() * 81,
      r = 10 + rand() * 19;
    c.fillStyle = "#282628";
    c.fillRect(x - r * 0.5, y, r, 3);
    c.beginPath();
    c.moveTo(x, y - r * 1.4);
    c.lineTo(x - r * 0.4, y - 2);
    c.lineTo(x, y - 2);
    c.fillStyle = "#ead4b0";
    c.fill();
  }
  for (let i = 0; i < 67000; i++) {
    c.fillStyle = rand() < 0.5 ? "#ead5a015" : "#15090718";
    c.fillRect(rand() * w, rand() * h, rand() * 6, 1 + rand());
  }
}

function velvet(mesh, material, x, sign) {
  const g = new T.PlaneGeometry(1, 1, 76, 24);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) + 0.5,
      v = p.getY(i) + 0.5;
    const fold = Math.sin(u * 36 + Math.sin(v * 4) * 0.65);
    const pinch = Math.exp(-((v - 0.41) ** 2) / 0.027);
    const span = 0.58 - 0.31 * pinch + 0.16 * v;
    p.setXYZ(
      i,
      sign * ((u - 0.5) * span - 0.09 * pinch),
      v * 3.46 + 0.021 * fold,
      0.055 * fold + 0.009 * Math.cos(u * 81) + 0.19 * pinch,
    );
  }
  g.computeVertexNormals();
  mesh(g, material, x, -1.04, -2.56);
}

// The large room faces retain their depth and mouldings at the low table angle.
// Structural lengths are in game coordinates, with the baize at y=0.
export function salonWalls({ mesh, box, mat, wood, gold, nap }) {
  const dark = 0x321b10,
    trim = 0x784227,
    fillet = 0xb07e45;
  const rand = seeded();
  const linen = mat(0x274139, 0.94, { map: nap });
  const curtain = mat(0x66251b, 0.88, { side: T.DoubleSide, map: nap });
  mesh(new T.BoxGeometry(3.19, 3.98, 0.1), linen, 0, 0.88, -2.89);
  for (const sign of [-1, 1]) {
    mesh(new T.BoxGeometry(0.15, 4, 11), linen, sign * 4.53, 0.88, 2.44);
    velvet(mesh, curtain, 2.85 + 1.12 * sign, sign);
    for (let i = 0; i < 11; i++) {
      const z = i - 2.38;
      box(sign * 4.43, -0.41, z, 0.13, 1.4, 1, dark);
      box(sign * 4.34, -0.38, z, 0.088, 1.3, 0.081, trim);
      box(sign * 4.401, 1.51, z, 0.056, 2.38, 0.061, dark);
      for (const y of [-0.98, 0.13, 0.23, 2.46, 2.53, 2.61, 2.75])
        box(sign * 4.37, y, z, 0.17, 0.053, 1, y === 0.13 ? fillet : trim);
    }
  }
  mesh(new T.BoxGeometry(9.4, 0.1, 11), wood, 0, 2.99, 2.42);
  for (let i = -3; i <= 6; i++) {
    box(i * 1.49, 2.88, 2.5, 0.125, 0.14, 11, dark);
    box(0, 2.88, i * 1.55, 9.1, 0.14, 0.118, dark);
  }
  // Staggered books with head bands and recessed label panels.
  box(-3, 1, -3.48, 3.05, 3.55, 0.12, 0x100b08);
  for (let j = 0; j < 3; j++) {
    const left = -4.48 + j * 0.982;
    for (let k = 0; k < 7; k++) {
      const y = -0.46 + k * 0.415;
      box(left + 0.49, y, -3.22, 0.98, 0.042, 0.51, trim);
      box(left + 0.49, y, -2.954, 0.98, 0.016, 0.019, fillet);
      let x = left + 0.062;
      while (x < left + 0.864) {
        const width = 0.038 + rand() * 0.061;
        const h = 0.198 + rand() * 0.165;
        const z = -3.055 + rand() * 0.075;
        const spine = [
          0x602f20, 0x3a2c1a, 0x243a35, 0x9b5632, 0x2a1815, 0x4b2020, 0x1c242e,
        ][Math.floor(rand() * 7)];
        box(
          x + width / 2,
          y + 0.02 + h / 2,
          z - 0.127,
          width - 0.003,
          h,
          0.254,
          spine,
        );
        for (const off of [0.049, h - 0.01, h - 0.046])
          box(
            x + width / 2,
            y + off,
            z + 0.002,
            width - 0.006,
            0.005,
            0.004,
            fillet,
          );
        if (rand() > 0.42)
          box(
            x + width / 2,
            y + h * 0.65,
            z + 0.002,
            width * 0.75,
            0.055,
            0.005,
            dark,
          );
        x += width;
      }
    }
  }
  for (const x of [-4.48, -3.5, -2.52, -1.54, 1.54, 4.18]) {
    box(x, 0.87, -3.06, 0.124, 3.9, 0.51, dark);
    for (const offset of [-0.048, 0.048])
      box(x + offset, 0.93, -2.796, 0.016, 3.46, 0.032, trim);
    box(x, 0.92, -2.788, 0.009, 3.45, 0.023, fillet);
  }
  for (const [y, d, t, col] of [
    [-1, 0.25, 0.11, dark],
    [-0.94, 0.24, 0.025, trim],
    [2.38, 0.25, 0.11, trim],
    [2.46, 0.31, 0.036, fillet],
    [2.57, 0.42, 0.18, dark],
    [2.72, 0.53, 0.12, trim],
    [2.82, 0.62, 0.04, fillet],
    [2.9, 0.72, 0.13, dark],
  ])
    box(0, y, -2.958, 9, t, d, col);
  box(-3, -0.77, -3, 3, 0.58, 0.28, dark);
  box(0, -0.41, -2.801, 3, 1.32, 0.091, dark);
  box(0, 0.28, -2.77, 3.02, 0.074, 0.18, trim);
  box(0, 0.32, -2.703, 3.04, 0.012, 0.07, fillet);
  const frame = (x, y, z, w, h, s, d, col) => {
    for (const side of [-1, 1]) {
      box(x + (side * w) / 2, y, z, s, h + s, d, col);
      box(x, y + (side * h) / 2, z, w - s, s, d, col);
    }
  };
  for (let i = -2; i <= 2; i++) {
    frame(i * 0.586, -0.35, -2.738, 0.5, 1.06, 0.036, 0.044, trim);
    frame(i * 0.586, -0.35, -2.73, 0.42, 0.98, 0.012, 0.022, fillet);
  }
  for (const x of [-1.225, 1.225])
    frame(x, 1.37, -2.802, 0.45, 1.88, 0.019, 0.021, fillet);
  const painting = painted(1024, 576, landscape);
  mesh(
    new T.PlaneGeometry(1.612, 0.912),
    new T.MeshBasicMaterial({ map: painting, color: 0xf5dbbd }),
    0,
    1.34,
    -2.753,
  );
  for (const [w, t, d, col] of [
    [1.62, 0.027, 0.06, fillet],
    [1.67, 0.029, 0.065, dark],
    [1.72, 0.056, 0.084, trim],
    [1.77, 0.017, 0.095, fillet],
    [1.807, 0.031, 0.074, dark],
  ])
    frame(0, 1.34, -2.759, w, w - 0.705, t, d, col);
  const glow = painted(256, 256, (c) => {
    const g = c.createRadialGradient(128, 128, 2, 128, 128, 128);
    g.addColorStop(0, "#ffc365ce");
    g.addColorStop(0.24, "#ffc37662");
    g.addColorStop(0.52, "#ffa53e26");
    g.addColorStop(1, "#ec944300");
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 256);
  });
  const lightPool = new T.MeshBasicMaterial({
    map: glow,
    blending: T.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
  const glass = new T.MeshBasicMaterial({ color: 0xffdfa1 });
  for (const x of [-1.225, 1.225]) {
    mesh(new T.PlaneGeometry(1.48, 2.5), lightPool, x, 1.37, -2.68);
    mesh(
      new T.CylinderGeometry(0.089, 0.09, 0.055, 28),
      gold,
      x,
      1.08,
      -2.737,
    ).rotation.x = Math.PI / 2;
    mesh(
      new T.CylinderGeometry(0.014, 0.014, 0.216, 12),
      gold,
      x,
      1.08,
      -2.63,
    ).rotation.x = Math.PI / 2;
    mesh(new T.CylinderGeometry(0.013, 0.02, 0.21, 12), gold, x, 1.146, -2.532);
    mesh(
      new T.CylinderGeometry(0.075, 0.108, 0.257, 36),
      glass,
      x,
      1.351,
      -2.532,
    );
    for (const [y, r] of [
      [1.223, 0.108],
      [1.476, 0.076],
    ])
      mesh(
        new T.TorusGeometry(r, 0.006, 6, 32),
        gold,
        x,
        y,
        -2.532,
      ).rotation.x = Math.PI / 2;
  }
  // Diffuse light from the two wall shades. Avoid extra per-fragment point lights.
  const bar = mesh(
    new T.CylinderGeometry(0.018, 0.018, 1.2, 16),
    gold,
    0,
    1.94,
    -2.62,
  );
  bar.rotation.z = Math.PI / 2;
  for (const x of [-0.38, 0.38])
    box(x, 1.94, -2.714, 0.012, 0.014, 0.19, fillet);
}

export function shadeGlass(lamp) {
  const rand = seeded();
  const grain = painted(512, 256, (ctx, w, h) => {
    ctx.fillStyle = "#ebd6b8";
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 23000; i++) {
      ctx.fillStyle = i % 2 ? "#fffdf648" : "#a66c382a";
      ctx.fillRect(rand() * w, rand() * h, rand() * 3 + 1, rand() * 3 + 1);
    }
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, "#542a1590");
    grad.addColorStop(0.42, "#fff2b637");
    grad.addColorStop(0.75, "#fff7e15e");
    grad.addColorStop(1, "#80351427");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  });
  grain.wrapS = T.RepeatWrapping;
  grain.wrapT = T.ClampToEdgeWrapping;
  // glTF exports the Blender V coordinate mirrored about 0.5.
  grain.repeat.y = 0.5;
  grain.offset.y = 0.5;
  lamp.traverse((o) => {
    if (!o.material?.emissive?.getHex()) return;
    o.material.emissiveMap = grain;
    o.material.roughness = 0.8;
  });
}
