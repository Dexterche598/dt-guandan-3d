import * as T from "./three-module.js";
import { chair } from "./upholstery.js";
import { painted } from "./paper.js";

export function club(scene, redraw, small) {
  const loader = new T.TextureLoader();
  function tile(name, n) {
    const map = loader.load("/art/" + name + ".webp", redraw);
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.repeat.set(n, n);
    map.anisotropy = 4;
    return map;
  }
  const leather = tile("hide", 5),
    grain = tile("walnut", 4),
    nap = tile("baize", 6);
  const mat = (color, roughness = 0.6, options = {}) =>
    new T.MeshStandardMaterial({ color, roughness, ...options });
  const wood = mat(0x633520, 0.36, {
    map: grain,
    bumpMap: grain,
    bumpScale: 0.004,
  });
  const hide = mat(0x45261c, 0.34, { bumpMap: leather, bumpScale: 0.015 });
  const gold = mat(0xdba860, 0.28, { metalness: 0.74 });
  const felt = mat(0x154a42, 0.94, {
    map: nap,
    bumpMap: nap,
    bumpScale: 0.003,
  });
  // A fine, directional nap at the scale of the player's fingertips.
  felt.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      `
 #include <map_fragment>
 vec2 fibre=floor(vMapUv*vec2(358.,485.));
 float lint=fract(52.982*fract(dot(fibre,vec2(.06711056,.00583715))));
 float weave=sin(vMapUv.x*69.+sin(vMapUv.y*43.));
 diffuseColor.rgb*=(.835+.33*lint+.015*weave);
 `,
    );
  };
  const mesh = (geo, m, x, y, z) => {
    const o = new T.Mesh(geo, m);
    o.position.set(x, y, z);
    scene.add(o);
    return o;
  };
  const cylinder = (r, h, y, m) =>
    mesh(new T.CylinderGeometry(r, r, h, 128), m, 0, y, 0);
  const ring = (r, t, y, m) => {
    const o = mesh(new T.TorusGeometry(r, t, 16, 160), m, 0, y, 0);
    o.rotation.x = -Math.PI / 2;
    return o;
  };
  scene.background = new T.Color(0x140e0a);
  // A small studio reflection map supplies highlights for polished metal and hide.
  const env = painted(256, 128, (x) => {
    x.fillStyle = "#241913";
    x.fillRect(0, 0, 256, 128);
    x.fillStyle = "#ffdda6";
    x.fillRect(32, 21, 92, 9);
    x.fillRect(190, 35, 12, 35);
    x.fillStyle = "#c2ddff";
    for (let i = 0; i < 5; i++) x.fillRect(i * 7, 36, 4, 28);
  });
  env.mapping = T.EquirectangularReflectionMapping;
  scene.environment = env;
  scene.environmentIntensity = 0.56;
  const fallback = new T.Group();
  scene.add(fallback);
  const start = scene.children.length;
  cylinder(1.18, 0.145, -0.081, wood);
  cylinder(1.09, 0.02, -0.01, felt).receiveShadow = true;
  ring(1.07, 0.005, 0.004, gold);
  ring(1.126, 0.054, 0.006, hide);
  ring(1.18, 0.004, -0.025, gold);
  ring(1.176, 0.009, -0.125, wood);
  const stitch = new T.InstancedMesh(
    new T.BoxGeometry(0.0015, 0.001, 0.007),
    mat(0xb69164),
    580,
  );
  const obj = new T.Object3D();
  for (let i = 0; i < 580; i++) {
    const a = (i * Math.PI) / 290;
    obj.position.set(1.098 * Math.cos(a), 0.0527, 1.098 * Math.sin(a));
    obj.rotation.y = -a;
    obj.updateMatrix();
    stitch.setMatrixAt(i, obj.matrix);
  }
  scene.add(stitch);
  fallback.add(...scene.children.slice(start));

  // Contact darkening falls off across the last few centimetres of cloth.
  const falloff = painted(512, 512, (x) => {
    const ramp = x.createRadialGradient(256, 256, 0, 256, 256, 256);
    ramp.addColorStop(0, "#04181000");
    ramp.addColorStop(0.72, "#06130d11");
    ramp.addColorStop(0.96, "#040c083b");
    ramp.addColorStop(1, "#090907bd");
    x.fillStyle = ramp;
    x.fillRect(0, 0, 512, 512);
  });
  const shadeCloth = mesh(
    new T.CircleGeometry(1.071, 128),
    new T.MeshBasicMaterial({
      map: falloff,
      transparent: true,
      depthWrite: false,
    }),
    0,
    0.0001,
    0,
  );
  shadeCloth.rotation.x = -Math.PI / 2;
  const logo = painted(768, 128, (x) => {
    x.fillStyle = "#e8c483";
    x.font = "bold 84px SimSun,serif";
    x.textAlign = "center";
    x.fillText("放 课 后 掼 蛋", 384, 96);
    for (const i of [12, 656]) x.fillRect(i, 62, 100, 3);
  });
  const stamp = mesh(
    new T.PlaneGeometry(0.57, 0.095),
    new T.MeshBasicMaterial({
      map: logo,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
    }),
    0,
    0.001,
    -0.985,
  );
  stamp.rotation.x = -Math.PI / 2;
  stamp.name = "stamp";
  // Club room in world coordinates. Batch the book spines, shelves and wall mouldings.
  const roomStart = scene.children.length;
  const boxes = [];
  const box = (x, y, z, w, h, d, color) =>
    boxes.push({ x, y, z, w, h, d, color });
  const floorWood = wood.clone();
  floorWood.roughness = 0.51;
  floorWood.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      `
      vec2 boards = vMapUv*vec2(1.7,14.);
      float row = floor(boards.y);
      boards.x += fract(row*.381966);
      float seed = fract(sin(dot(floor(boards),vec2(5.31,13.77)))*4313.);
      vec2 seam = min(fract(boards),1.-fract(boards));
      vec2 width = max(fwidth(boards),vec2(.001,.008));
      vec2 joint = smoothstep(vec2(0.),width,seam);
      diffuseColor.rgb *= texture2D(map,vMapUv+vec2(seed,.37*seed)).rgb
        * (.79+.4*seed) * (.64+.36*joint.x*joint.y);
    `,
    );
  };
  const floor = mesh(new T.BoxGeometry(12, 0.1, 12), floorWood, 0, -0.72, 0);
  const rug = painted(768, 768, (x) => {
    x.fillStyle = "#3c1d19";
    x.fillRect(0, 0, 768, 768);
    for (let i = 0; i < 57000; i++) {
      x.fillStyle = i % 2 ? "#ad875833" : "#13090655";
      x.fillRect(Math.random() * 768, Math.random() * 768, 3, 2);
    }
    for (const i of [8, 12, 15, 40, 45, 49, 52]) {
      x.strokeStyle = "#af8957";
      x.lineWidth = i === 40 ? 3 : 1;
      x.strokeRect(i, i, 768 - i * 2, 768 - i * 2);
    }
    for (let r = 0; r < 4; r++) {
      x.fillStyle = "#c59e66";
      for (let i = 32; i < 750; i += 18) {
        x.save();
        x.translate(i, 28);
        x.rotate(Math.PI / 4);
        x.fillRect(-4, -4, 8, 8);
        x.restore();
      }
      x.translate(768, 0);
      x.rotate(Math.PI / 2);
    }
  });
  const carpet = mesh(
    new T.BoxGeometry(3.87, 0.02, 3.87),
    mat(0xffffff, 0.97, { map: rug }),
    0,
    -0.65,
    0,
  );
  fallback.add(
    cylinder(0.22, 0.64, -0.4, wood),
    cylinder(0.51, 0.08, -0.61, wood),
  );

  box(0, 1, -3.5, 12, 5, 0.1, 0x301911);
  for (let j = -5; j <= 5; j++) {
    box(j, 0.8, -3.24, 0.08, 3.4, 0.45, 0x5e341e);
    for (let k = 0; k < 6; k++) {
      const y = k * 0.39 - 0.68;
      box(j + 0.5, y, -3.22, 1, 0.045, 0.48, 0x61361f);
      for (let i = 0; i < 12; i++) {
        const h =
            0.21 + 0.12 * (0.5 + 0.5 * Math.sin(j * 25 + i * 79 + k * 42)),
          x = j + 0.09 + i * 0.074;
        box(
          x,
          y + h / 2 + 0.02,
          -3.15,
          0.07,
          h,
          0.23,
          [0x6c3422, 0x45291b, 0x344442, 0x794c29, 0x291613][
            Math.abs(i + j * 17 + k * 3) % 5
          ],
        );
        box(x, y + h - 0.04, -3.032, 0.067, 0.009, 0.008, 0xb18553);
        box(x, y + h - 0.055, -3.032, 0.067, 0.003, 0.008, 0xe9c488);
        box(x, y + 0.065, -3.032, 0.067, 0.007, 0.008, 0xd9ac70);
      }
    }
  }
  for (let j = -5; j <= 5; j++) {
    box(j, 0.74, -2.97, 0.092, 3, 0.046, 0x3d2118);
    for (const offset of [-0.037, 0.037])
      box(j + offset, 0.74, -2.943, 0.006, 3, 0.006, 0x9f713e);
    for (let k = 0; k < 6; k++)
      box(j + 0.5, k * 0.39 - 0.68, -2.971, 1, 0.007, 0.012, 0xa2673f);
  }
  const shelves = new T.InstancedMesh(
    new T.BoxGeometry(),
    mat(0xffffff),
    boxes.length,
  );
  obj.rotation.set(0, 0, 0);
  boxes.forEach(({ x, y, z, w, h, d, color }, i) => {
    obj.position.set(x, y, z);
    obj.scale.set(w, h, d);
    obj.updateMatrix();
    shelves.setMatrixAt(i, obj.matrix);
    shelves.setColorAt(i, new T.Color(color));
  });
  scene.add(shelves);
  const pane = painted(768, 768, (x, w, h) => {
    const sky = x.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#131c2f");
    sky.addColorStop(1, "#294665");
    x.fillStyle = sky;
    x.fillRect(0, 0, w, h);

    for (let i = 0; i < 22; i++) {
      const left = i * 39,
        roof = 220 + Math.random() * 265;
      x.fillStyle = i % 2 ? "#101b2d" : "#192942";
      x.fillRect(left, roof, 39, h);
      for (let j = 0; j < 3; j++)
        for (let y = roof + 5; y < h; y += 15) {
          if (Math.random() > 0.37) continue;
          x.fillStyle = Math.random() > 0.6 ? "#ffcf8c" : "#99c9eb";
          x.fillRect(
            left + 5 + j * 11,
            y,
            4 + Math.random() * 3,
            3 + Math.random() * 3,
          );
        }
    }
    for (let i = 0; i < 2000; i++) {
      x.fillStyle = i % 3 ? "#bbdeff33" : "#ffe3b966";
      x.fillRect(Math.random() * w, Math.random() * h, 0.7, Math.random() * 4);
    }
  });
  mesh(
    new T.BoxGeometry(2.5, 3, 0.09),
    new T.MeshBasicMaterial({ map: pane }),
    2.85,
    0.85,
    -2.86,
  );
  for (let i = 0; i <= 5; i++)
    mesh(new T.BoxGeometry(0.05, 3, 0.09), wood, 1.6 + i * 0.5, 0.85, -2.78);
  for (const y of [-0.3, 0.34, 1.02])
    mesh(new T.BoxGeometry(2.55, 0.04, 0.11), wood, 2.85, y, -2.78);

  const seat = chair(hide, wood, gold, small);
  const chairs = [];
  for (const a of [0, Math.PI / 2, -Math.PI / 2]) {
    const copy = seat.clone();
    copy.position.set(-1.778 * Math.sin(a), -0.025, -1.778 * Math.cos(a));
    copy.rotation.y = a;
    scene.add(copy);
    chairs.push(copy);
  }
  for (const [x, z, y, r] of [
    [-1.37, -1.82, 0.088, 0.154],
    [0.05, -0.01, 2.57, 0.46],
  ]) {
    const lamp = new T.PointLight(0xffb363, 0.86, 3);
    lamp.position.set(x, y - 0.09, z);
    scene.add(lamp);
    const shade = mesh(
      new T.CylinderGeometry(r * 0.68, r, r * 0.93, 40),
      new T.MeshBasicMaterial({ color: 0xffd999 }),
      x,
      y,
      z,
    );
    if (x < 0) {
      const silk = painted(512, 128, (ctx, w, h) => {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, "#94521a");
        g.addColorStop(0.3, "#ffcb7d");
        g.addColorStop(0.76, "#ffedc0");
        g.addColorStop(1, "#ce8f49");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
        for (let k = 0; k < w; k += 6) {
          ctx.fillStyle = "#54180228";
          ctx.fillRect(k, 0, 1, h);
          ctx.fillStyle = "#fff5d042";
          ctx.fillRect(k + 2, 0, 1, h);
        }
      });
      shade.material = new T.MeshBasicMaterial({ map: silk });
      for (const sign of [-1, 1])
        mesh(
          new T.TorusGeometry(r * (sign === 1 ? 0.68 : 1), 0.004, 6, 48),
          gold,
          x,
          y + sign * r * 0.465,
          z,
        ).rotation.x = -Math.PI / 2;
      const foot = [
        [0.09, -0.48],
        [0.095, -0.463],
        [0.075, -0.45],
        [0.046, -0.447],
        [0.042, -0.412],
        [0.032, -0.41],
        [0.028, -0.375],
        [0.017, -0.369],
        [0.015, -0.17],
        [0.034, -0.155],
        [0.035, -0.13],
        [0.016, -0.11],
        [0.013, 0],
      ];
      mesh(
        new T.LatheGeometry(
          foot.map((p) => new T.Vector2(...p)),
          40,
        ),
        gold,
        x,
        y,
        z,
      );
      mesh(
        new T.CylinderGeometry(0.052, 0.066, 0.62, 28),
        wood,
        x,
        y - 0.84,
        z,
      );
      mesh(
        new T.TorusGeometry(0.391, 0.003, 8, 80),
        gold,
        x,
        y - 0.479,
        z,
      ).rotation.x = -Math.PI / 2;
      for (let i = 0; i < 3; i++) {
        const book = mesh(
          new T.BoxGeometry(0.155, 0.03, 0.195),
          mat([0x2a1c11, 0x69361e, 0x2c362c][i]),
          x + 0.181,
          y - 0.465 + i * 0.031,
          z - 0.03,
        );
        book.rotation.y = 0.18 * i;
      }
      mesh(new T.CylinderGeometry(0.4, 0.41, 0.08, 48), wood, x, y - 0.52, z);

      const halo = painted(128, 128, (ctx) => {
        const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
        g.addColorStop(0, "#ffbe6744");
        g.addColorStop(1, "#ff9f3700");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 128, 128);
      });
      const glow = new T.Sprite(
        new T.SpriteMaterial({
          map: halo,
          blending: T.AdditiveBlending,
          depthWrite: false,
        }),
      );
      glow.scale.set(0.55, 0.49, 1);
      glow.position.set(x, y, z + 0.24);
      scene.add(glow);
    } else shade.material = gold;
  }
  scene.add(new T.HemisphereLight(0xffefde, 0x927766, 0.29));
  const key = new T.SpotLight(0xfff9ee, 9.1, 5, 0.69, 0.92, 2);
  key.position.set(-0.45, 1.67, -0.28);
  key.castShadow = true;
  key.shadow.mapSize.setScalar(small ? 512 : 1024);
  key.shadow.camera.near = 0.2;
  key.shadow.bias = -0.00018;
  scene.add(key, key.target);
  const rim = new T.PointLight(0xa6cfff, 4.4, 5);
  rim.position.set(1.8, 0.95, -1.7);
  scene.add(rim);
  const wallLamp = new T.PointLight(0xffae67, 1.04, 3);
  wallLamp.position.set(0.36, 0.46, -2.45);
  scene.add(wallLamp);
  mesh(new T.BoxGeometry(2.55, 0.62, 0.25), wood, 2.85, -0.81, -2.68);
  scene.fog = new T.FogExp2(0x0a0809, 0.128);
  const staticRoom = scene.children.slice(roomStart);
  const contact = painted(128, 128, (ctx) => {
    const shade = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    shade.addColorStop(0, "#080403e6");
    shade.addColorStop(0.46, "#08040394");
    shade.addColorStop(1, "#08040300");
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 128, 128);
  });
  const shade = new T.MeshBasicMaterial({
    map: contact,
    transparent: true,
    depthWrite: false,
  });
  const patch = new T.PlaneGeometry(1.62, 1.48);
  return {
    felt,
    install(asset) {
      fallback.visible = false;
      scene.add(asset.root, ...asset.racks);
      this.felt = asset.felt;
      shadeCloth.scale.setScalar(asset.radius / 1.071);
      shadeCloth.position.y = 0.00055;
      hide.color.set(0x603522);
      hide.roughness = 0.45;
      key.position.copy(asset.light.pos);
      key.intensity = 8.55;
      key.angle = 0.77;
      key.penumbra = 0.94;
      floor.position.y = -0.76 * asset.unit - 0.07;
      carpet.position.y = floor.position.y + 0.06;
      chairs.forEach((copy, i) => {
        const anchor = asset.seats[[2, 3, 1][i]];
        copy.position.copy(anchor.pos);
        copy.rotation.y = anchor.yaw;
        copy.scale.setScalar(1.18);
        const foot = copy.localToWorld(new T.Vector3(0, 0, 0.28));
        mesh(
          patch,
          shade,
          foot.x,
          carpet.position.y + 0.011,
          foot.z,
        ).rotation.x = -Math.PI / 2;
      });
      mesh(patch, shade, 0, carpet.position.y + 0.011, 0).rotation.x =
        -Math.PI / 2;
      asset.batchRoom(staticRoom, scene);
      redraw();
    },
  };
}
