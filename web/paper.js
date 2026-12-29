import * as T from "./three-module.js";
import { rank, suit, ranks, wild } from "./rules.js";
import { suits } from "./kit.js";

export function painted(w, h, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d"), w, h);
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Width is one unit. Sample both skins of the sheet, then stitch the entire
// rounded perimeter. The hinge is just below the printed upper-left index.
export function sheet(bend) {
  const nx = 16,
    ny = 28,
    stride = nx + 1,
    count = stride * (ny + 1);
  const points = [],
    uv = [],
    indices = [],
    border = [];
  const g = new T.BufferGeometry();
  for (let side = 0; side < 2; side++) {
    for (let j = 0; j <= ny; j++) {
      const t = j / ny,
        v = 0.5 - 0.5 * Math.cos(t * Math.PI),
        y = 1.4 * v;
      const r = 0.065,
        d = Math.max(0, r - Math.min(y, 1.4 - y)),
        trim = r - Math.sqrt(Math.max(0, r * r - d * d));
      for (let i = 0; i <= nx; i++) {
        const u = trim + ((1 - 2 * trim) * i) / nx;
        const z =
          bend *
          (0.17 * v * v -
            0.34 * (u - 0.42) ** 2 +
            0.065 * (u - 0.5) * (v - 0.5));
        points.push(u - 0.13, 0.16 - y, z + (side ? -0.0038 : 0.0038));
        uv.push(side ? 1 - u : u, 1 - v);
        const a = side * count + j * stride + i,
          b = a + stride;
        if (j < ny && i < nx)
          indices.push(
            ...(side
              ? [a, a + 1, b, b, a + 1, b + 1]
              : [a, b, a + 1, b, b + 1, a + 1]),
          );
      }
    }
  }
  for (let j = 0; j < ny; j++) border.push(j * stride);
  for (let i = 0; i < nx; i++) border.push(ny * stride + i);
  for (let j = ny; j > 0; j--) border.push(j * stride + nx);
  for (let i = nx; i > 0; i--) border.push(i);
  for (const a of border) {
    for (const k of [a, a + count]) {
      points.push(...points.slice(k * 3, k * 3 + 3));
      uv.push(0, 0);
    }
  }
  for (let i = 0; i < border.length; i++) {
    const a = count * 2 + i * 2,
      b = count * 2 + ((i + 1) % border.length) * 2;
    indices.push(a, a + 1, b, b, a + 1, b + 1);
  }
  // Each triangle has a single surface. Keeping the three surfaces in one
  // draw also avoids three submissions per card in the shadow pass.
  const surface = new Uint8Array(points.length / 3);
  surface.fill(1, count, count * 2);
  surface.fill(2, count * 2);
  g.setAttribute("surface", new T.BufferAttribute(surface, 1));
  g.setIndex(indices);
  g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  // Bending impulse during a flip, hover or lift. Transform both skins and
  // the rim alike, keeping their shared edge watertight for ray tests.
  if (bend > 0.1) {
    const curled = g.clone();
    const pos = curled.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        t = (pos.getY(i) + 1.24) / 1.4;
      // Let the free corner flex more than the short edge around the index.
      const curl = t * t * (0.03 - 0.17 * (x - 0.08) ** 2 - 0.035 * x);
      pos.setZ(i, pos.getZ(i) + curl);
      pos.setX(i, x - 0.022 * t * t * x ** 3);
      pos.setY(i, pos.getY(i) - 0.024 * t * t * (x + 0.35));
    }
    curled.computeVertexNormals();
    g.morphAttributes.position = [pos];
    g.morphAttributes.normal = [curled.attributes.normal];
  }
  return g;
}

export function paperMaterial(map, back) {
  const material = new T.MeshStandardMaterial({ map, roughness: 0.72 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.cardBack = { value: back };
    shader.vertexShader =
      "attribute float surface; varying float stock;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nstock=surface;",
      );
    shader.fragmentShader =
      "uniform sampler2D cardBack; varying float stock;\n" +
      shader.fragmentShader
        .replace(
          "#include <map_fragment>",
          `
        vec4 face = texture2D(map, vMapUv);
        vec4 reversePrint = texture2D(cardBack, vMapUv);
        diffuseColor *= stock < .5 ? face : stock < 1.5 ? reversePrint : vec4(.63,.485,.31,1.);
      `,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          `
        #include <roughnessmap_fragment>
        if(stock > .5) roughnessFactor = stock < 1.5 ? .57 : .84;
      `,
        );
  };
  return material;
}
// Generate the stock only once. Reuse the same fibres across reprints,
// including a card moving from a hidden position to the end of the fan.
let stock;
function paperStock(w, h) {
  if (stock) return stock;
  stock = document.createElement("canvas");
  stock.width = w;
  stock.height = h;
  const ctx = stock.getContext("2d");
  ctx.fillStyle = "#fffdf5";
  ctx.fillRect(0, 0, w, h);
  const pixels = ctx.getImageData(0, 0, w, h);
  let seed = 3911;
  for (let i = 0; i < pixels.data.length; i += 4) {
    const x = (i / 4) % w,
      y = Math.floor(i / 4 / w);
    const n =
      (((seed = Math.imul(seed, 1664525) + 1013904223) >>> 24) / 255) * 12 +
      2.6 * Math.sin(x * 2.5 + y * 0.22) +
      2 * Math.sin(y * 1.75);
    for (let k = 0; k < 3; k++) pixels.data[i + k] -= n;
  }
  ctx.putImageData(pixels, 0, 0);
  return stock;
}
let paths;
export function printCard(c, l, band, eligible, slim = false, covered = false) {
  paths ??= suits.map((s) => new Path2D(s));
  return painted(320, 448, (ctx, w, h) => {
    const r = rank(c),
      s = suit(c),
      joker = r > 12,
      ink = ["#141417", "#ae1025", "#105747", "#cd5014"][joker ? r - 13 : s];
    function pip(x, y, size, flip = false) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(size / 24, ((flip ? -1 : 1) * size) / 24);
      ctx.translate(-12, -12);
      ctx.fill(paths[s]);
      ctx.restore();
    }
    ctx.drawImage(paperStock(w, h), 0, 0);
    const light = ctx.createLinearGradient(0, 0, w * 0.78, h);
    light.addColorStop(0, "#fff9ec45");
    light.addColorStop(0.44, "#794d2007");
    light.addColorStop(1, "#41241168");
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, w, h);
    const lip = ctx.createLinearGradient(0, 0, 12, 0);
    lip.addColorStop(0, "#9d7b4e88");
    lip.addColorStop(0.24, "#fffdf3");
    lip.addColorStop(1, "#fffdf300");
    ctx.fillStyle = lip;
    ctx.fillRect(0, 0, 12, h);

    ctx.strokeStyle = eligible ? "#ff981c" : "#c6b49b";
    ctx.lineWidth = eligible ? 14 : 2;
    ctx.beginPath();
    ctx.roundRect(1, 1, w - 2, h - 2, 19);
    ctx.stroke();
    if (band) {
      ctx.fillStyle = band;
      ctx.fillRect(9, 2, w - 18, 12);
    }
    ctx.fillStyle = ink;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let i = 0; i < 2; i++) {
      ctx.save();
      if (i) {
        ctx.translate(w, h);
        ctx.rotate(Math.PI);
      }
      const x = slim ? 32 : 42;
      if (joker) {
        ctx.font = "bold 43px Georgia,serif";
        [..."JOKER"].forEach((letter, i) =>
          ctx.fillText(letter, x, 36 + 34 * i, 49),
        );
      } else {
        ctx.font = "bold 79px Georgia,serif";
        ctx.fillText(ranks[r], x, 58, slim ? 53 : 70);
        pip(x, 128, slim ? 47 : 53);
        if (r === l) {
          ctx.fillStyle = wild(c, l) ? "#a81721" : "#88601e";
          ctx.font = "bold 36px SimSun,serif";
          ctx.fillText(wild(c, l) ? "配" : "级", x, 174);
        }
      }
      ctx.restore();
    }
    if (covered) {
      ctx.translate(160, 224);
      ctx.scale(0.65, 0.83);
      ctx.translate(-160, -224);
    }
    const n = r + 2;
    if (n <= 10) {
      const rows =
        n < 4
          ? []
          : n < 6
            ? [0.15, 0.85]
            : n < 9
              ? [0.15, 0.5, 0.85]
              : [0.15, 0.38, 0.62, 0.85];
      const mid = {
        2: [0.15, 0.85],
        3: [0.15, 0.5, 0.85],
        5: [0.5],
        7: [0.325],
        8: [0.325, 0.675],
        9: [0.5],
        10: [0.265, 0.735],
      };
      for (const t of rows)
        for (const x of [108, 212]) pip(x, t * h, 52, t > 0.5);
      for (const t of mid[n] || []) pip(160, t * h, 52, t > 0.5);
    } else {
      ctx.strokeStyle = "#b08a4c";
      ctx.lineWidth = 2;
      for (let i = 0; i < 32; i++) {
        ctx.beginPath();
        ctx.ellipse(160, 221, 84, 42, (i * Math.PI) / 32, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (joker) {
        ctx.font = "bold 40px Georgia,serif";
        ctx.fillText("JOKER", 160, 222);
      } else pip(160, 221, 121);
    }
  });
}

export function reverse() {
  return painted(256, 360, (x, w, h) => {
    x.fillStyle = "#f3e7cf";
    x.fillRect(0, 0, w, h);
    x.fillStyle = "#541827";
    x.fillRect(10, 10, w - 20, h - 20);
    x.strokeStyle = "#d5ae83";
    x.lineWidth = 2;
    for (const i of [15, 21, 30]) x.strokeRect(i, i, w - i * 2, h - i * 2);
    x.translate(w / 2, h / 2);
    x.lineWidth = 1;
    for (let i = 0; i < 72; i++) {
      x.rotate(Math.PI / 36);
      x.beginPath();
      x.ellipse(0, 0, 87, 24, 0, 0, Math.PI * 2);
      x.stroke();
    }
    for (const y of [-115, 115])
      for (const a of [-56, 0, 56]) {
        x.beginPath();
        x.moveTo(a - 24, y);
        x.lineTo(a, y - 25);
        x.lineTo(a + 24, y);
        x.lineTo(a, y + 25);
        x.closePath();
        x.stroke();
      }
  });
}
