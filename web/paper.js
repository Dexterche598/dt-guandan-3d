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
  const held = bend > 0.1;
  const nx = held ? 14 : 8,
    ny = held ? 26 : 16,
    stride = nx + 1,
    count = stride * (ny + 1),
    half = held ? 0.006 : 0.0034,
    bevel = half * 1.5,
    radius = 0.065 - bevel;
  const points = [],
    uv = [],
    indices = [],
    border = [];
  const g = new T.BufferGeometry();
  // Sample each quarter circle by angle, then use evenly spaced rows.
  // Leave an inset for the rolled edge of the cut stock.
  const corners = held ? 5 : 4;
  const height = (j) =>
    j < corners
      ? bevel + radius * (1 - Math.cos((j * Math.PI) / (2 * corners)))
      : 0.065 + (1.27 * (j - corners)) / (ny - 2 * corners);
  for (let side = 0; side < 2; side++) {
    for (let j = 0; j <= ny; j++) {
      const y = j <= ny / 2 ? height(j) : 1.4 - height(ny - j),
        v = y / 1.4,
        d = Math.max(0, 0.065 - Math.min(y, 1.4 - y)),
        trim = 0.065 - Math.sqrt(Math.max(0, radius ** 2 - d ** 2));
      for (let i = 0; i <= nx; i++) {
        const u = trim + ((1 - 2 * trim) * i) / nx;
        const z = held
          ? bend *
            (0.2 * v * v -
              0.43 * (u - 0.4) ** 2 +
              0.085 * (u - 0.5) * (v - 0.5))
          : bend * (0.4 * (2 * v - 1) ** 4 - 0.68 * (u - 0.5) ** 2);
        points.push(u - 0.13, 0.16 - y, z + (side ? -half : half));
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
  // The edge has two sloping shoulders and a narrow core. Its own UVs
  // run around the perimeter and through the thickness of the paper.
  const outline = [];
  for (const [i, a] of border.entries()) {
    const x = points[3 * a],
      y = points[3 * a + 1];
    const dx = (x - T.MathUtils.clamp(x, -0.065, 0.805)) / radius,
      dy = (y - T.MathUtils.clamp(y, -1.175, 0.095)) / radius;
    const front = points[3 * a + 2],
      rear = points[3 * (a + count) + 2];
    outline.push({ vertex: points.length / 3 + 2, dx, dy });
    points.push(
      x,
      y,
      front,
      x + dx * bevel,
      y + dy * bevel,
      front - half * 0.67,
      x + dx * bevel,
      y + dy * bevel,
      rear + half * 0.67,
      x,
      y,
      rear,
    );
    for (const depth of [0, 0.335, 0.665, 1]) uv.push(i, depth);
    for (let k = 0; k < 3; k++) {
      const p = count * 2 + i * 4 + k,
        q = count * 2 + ((i + 1) % border.length) * 4 + k;
      indices.push(p, p + 1, q, q, p + 1, q + 1);
    }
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
  if (held) {
    const curled = g.clone();
    const pos = curled.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        t = (pos.getY(i) + 1.24) / 1.4;
      // Let the free corner flex more than the short edge around the index.
      const curl = t * t * (0.052 - 0.19 * (x - 0.08) ** 2 - 0.041 * x);
      pos.setZ(i, pos.getZ(i) + curl);
      pos.setX(i, x - 0.022 * t * t * x ** 3);
      pos.setY(i, pos.getY(i) - 0.024 * t * t * (x + 0.35));
    }
    curled.computeVertexNormals();
    g.morphAttributes.position = [pos];
    g.morphAttributes.normal = [curled.attributes.normal];
  }
  g.userData.outline = outline;
  return g;
}

// One depth-tested strip batch per camera. Follow the actual deformed rim,
// including during a lift. Only the exposed part of a shadow is blended.
export function contactShadows(scene, sheetGeometry, capacity) {
  const hand = !!sheetGeometry.morphAttributes.position;
  const outline = sheetGeometry.userData.outline;
  const count = outline.length;
  const geometry = new T.BufferGeometry();
  const position = new T.BufferAttribute(
    new Float32Array(capacity * count * 6),
    3,
  );
  position.setUsage(T.DynamicDrawUsage);
  geometry.setAttribute("position", position);
  const indices = [],
    uv = [];
  for (let c = 0; c < capacity; c++) {
    for (let i = 0; i < count; i++) {
      const a = 2 * (c * count + i),
        b = 2 * (c * count + ((i + 1) % count));
      indices.push(a, a + 1, b, b, a + 1, b + 1);
      // The top edges of adjacent cards overlap for most of their width.
      const weight = hand ? 1 - 0.17 * Math.max(0, outline[i].dy) : 1;
      uv.push(0, weight, 1, weight);
    }
  }
  geometry.setIndex(indices);
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  const shade = new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `
      varying float fade;
      void main(){
        fade = (1. - uv.x) * uv.y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
      fragmentShader: `
      varying float fade;
      void main(){
        gl_FragColor = vec4(0.,0.,0., ${hand ? ".33" : ".68"} * fade * fade * fade);
      }`,
    }),
  );
  shade.frustumCulled = false;
  shade.raycast = () => {};
  scene.add(shade);
  const p = new T.Vector3(),
    outer = new T.Vector3();
  return (actors) => {
    let n = 0;
    for (const { mesh } of actors.values()) {
      if (mesh.parent !== scene || !mesh.visible) continue;
      mesh.updateMatrix();
      const width = hand ? 0.135 + 0.08 * mesh.morphTargetInfluences[0] : 0.11;
      for (const { vertex, dx, dy } of outline) {
        mesh.getVertexPosition(vertex, p);
        outer.set(p.x + width * dx, p.y + width * dy, p.z);
        p.applyMatrix4(mesh.matrix);
        outer.applyMatrix4(mesh.matrix);
        position.setXYZ(n++, p.x, p.y, p.z);
        position.setXYZ(n++, outer.x, outer.y, outer.z);
      }
    }
    shade.visible = n > 0;
    geometry.setDrawRange(0, n * 3);
    if (!n) return;
    position.clearUpdateRanges();
    position.addUpdateRange(0, n * 3);
    position.needsUpdate = true;
  };
}

export function paperMaterial(map, back) {
  const material = new T.MeshStandardMaterial({ map, roughness: 0.51 });
  if (map === back) material.defines.BACK_ONLY = 1;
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
        float core = smoothstep(.12,.36,min(vMapUv.y,1.-vMapUv.y));
        vec3 edge = mix(vec3(1.,.95,.82),vec3(.47,.33,.21),core);
        diffuseColor.rgb *= stock < .5 ? face.rgb : stock < 1.5 ? reversePrint.rgb : edge;
        #if NUM_SPOT_LIGHTS > 0 && !defined(BACK_ONLY)
          if(stock < .5) diffuseColor.rgb *= .79;
        #endif
      `,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          `
        #include <roughnessmap_fragment>
        if(stock > .5) roughnessFactor = stock < 1.5 ? .43 : .68;
      `,
        )
        .replace(
          "#include <opaque_fragment>",
          `
        // The hand camera has no room environment. Approximate the broad
        // frosted window reflected by the varnish in view space.
        #if NUM_DIR_LIGHTS > 0
          vec3 view = normalize(vViewPosition);
          vec3 reflection = reflect(-view, normal);
          float pane = dot(reflection, normalize(vec3(.42,.56,.72)));
          float sheen = smoothstep(.87,1.,pane);
          outgoingLight -= .6 * (1.-diffuseColor.g) * totalSpecular;
          // The bottom of the hand falls outside the pool of lamplight.
          outgoingLight *= 1.06 - .32 * smoothstep(.10,.41,view.y);
          outgoingLight += vec3(.14,.17,.21) * sheen * sheen
            * (.045 + .955 * diffuseColor.g);
        #endif
        #include <opaque_fragment>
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
    const n =
      (((seed = Math.imul(seed, 1664525) + 1013904223) >>> 24) / 255) * 15;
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
    if (eligible) {
      ctx.strokeStyle = "#ff981c";
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.roundRect(3, 3, w - 6, h - 6, 19);
      ctx.stroke();
    }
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
      // Keep central pips clear of the narrow exposed strip on wide screens.
      ctx.translate(177, 224);
      ctx.scale(0.54, 0.83);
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
