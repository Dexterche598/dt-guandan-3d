import { salonWalls, shadeGlass, seeded } from "./salon.js";
import * as T from "./three-module.js";
import { batchFallback } from "./furniture.js";
import { chair } from "./upholstery.js";
import { painted } from "./paper.js";

export function club(scene, redraw, small) {
  const rand = seeded();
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
  // Equirectangular reflection proxy, seen from the centre of the baize.
  // Warm ceiling, two wall lights and the mullions of the right-hand window.
  const env = painted(256, 128, (x) => {
    const bounce = x.createLinearGradient(0, 0, 0, 128);
    for (const [t, color] of [
      [0, "#5c3823"],
      [0.35, "#362317"],
      [0.57, "#201510"],
      [1, "#0c0908"],
    ])
      bounce.addColorStop(t, color);
    x.fillStyle = bounce;
    x.fillRect(0, 0, 256, 128);
    x.fillStyle = "#ffdda6";
    x.fillRect(0, 0, 256, 13);
    x.fillStyle = "#edaf68";
    for (const u of [46, 82]) x.fillRect(u - 2, 43, 4, 7);
    x.fillRect(24, 55, 8, 5);
    x.fillStyle = "#adc6e8";
    for (let i = 0; i < 5; i++) {
      x.fillRect(86 + i * 4, 42, 3, 11);
      x.fillRect(86 + i * 4, 54, 3, 8);
    }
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
  const box = (x, y, z, w, h, d, color, yaw = 0) =>
    boxes.push({ x, y, z, w, h, d, color, yaw });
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
      x.fillRect(rand() * 768, rand() * 768, 3, 2);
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

  salonWalls({ mesh, box, mat, wood, gold, nap });
  const pane = painted(768, 768, (x, w, h) => {
    const sky = x.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#131c2f");
    sky.addColorStop(1, "#294665");
    x.fillStyle = sky;
    x.fillRect(0, 0, w, h);

    // Distant buildings fade into blue haze behind the nearer row.
    for (let i = 0; i < 35; i++) {
      const y = 145 + rand() * 185;
      x.fillStyle = i % 2 ? "#233759" : "#1e3252";
      x.fillRect(i * 24, y, 19 + rand() * 17, h);
      for (let k = 0; k < 15; k++) {
        x.fillStyle = rand() < 0.4 ? "#ffd69d75" : "#a8d9ff73";
        x.fillRect(
          i * 24 + Math.floor(rand() * 3) * 6 + 3,
          y + Math.floor(rand() * 23) * 9 + 4,
          2.5,
          3,
        );
      }
    }
    for (let i = 0; i < 22; i++) {
      const left = i * 39,
        roof = 220 + rand() * 265;
      x.fillStyle = i % 2 ? "#101b2d" : "#192942";
      x.fillRect(left, roof, 39, h);
      for (let j = 0; j < 3; j++)
        for (let y = roof + 5; y < h; y += 15) {
          if (rand() > 0.37) continue;
          x.fillStyle = rand() > 0.6 ? "#ffcf8c" : "#99c9eb";
          x.fillRect(left + 5 + j * 11, y, 4 + rand() * 3, 3 + rand() * 3);
        }
    }
    const reflections = x.createLinearGradient(0, 0, w, 0);
    for (const [t, col] of [
      [0, "#ee9d5160"],
      [0.16, "#ee9d5110"],
      [0.62, "#90b4ea09"],
      [1, "#100d1c7a"],
    ])
      reflections.addColorStop(t, col);
    x.fillStyle = reflections;
    x.fillRect(0, 0, w, h);
    for (let i = 0; i < 2000; i++) {
      x.fillStyle = i % 3 ? "#bbdeff33" : "#ffe3b966";
      x.fillRect(rand() * w, rand() * h, 0.7, rand() * 4);
    }
  });
  mesh(
    new T.BoxGeometry(2.52, 3, 0.09),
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
  let oldShade, ceilingLight;
  const sideTableTop = new T.Vector3();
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
        // Hard covers over a recessed page block. Keep them in the shelf draw.
        const angle = 0.18 * i,
          c = Math.cos(angle),
          sn = Math.sin(angle);
        const cover = [0x372019, 0x692618, 0x243f36][i];
        const layer = (u, v, t, w, h, d, color) =>
          box(
            x + 0.208 + u * c + t * sn,
            y - 0.465 + i * 0.03 + v,
            z - 0.03 + t * c - u * sn,
            w,
            h,
            d,
            color,
            angle,
          );
        for (const v of [-0.013, 0.013])
          layer(0, v, 0, 0.155, 0.004, 0.195, cover);
        layer(-0.074, 0, 0, 0.008, 0.025, 0.195, cover);
        layer(0, 0, 0, 0.145, 0.022, 0.187, 0xc4a67b);
        for (const t of [-0.076, -0.07, 0.07, 0.076])
          layer(-0.078, 0, t, 0.0015, 0.022, 0.002, 0xc99045);
        if (i === 2) {
          for (const sign of [-1, 1]) {
            layer(sign * 0.062, 0.0152, 0, 0.001, 0.0005, 0.167, 0xc39859);
            layer(0, 0.0152, sign * 0.083, 0.125, 0.0005, 0.001, 0xc39859);
          }
          for (let k = -2; k <= 2; k++)
            layer(
              0,
              0.0153,
              0.007 * k,
              0.062 - Math.abs(k) * 0.017,
              0.0006,
              0.002,
              0xc39859,
            );
        }
      }
      mesh(new T.CylinderGeometry(0.4, 0.41, 0.08, 48), wood, x, y - 0.52, z);
      sideTableTop.set(x, y - 0.48, z);

      const halo = painted(256, 256, (ctx) => {
        const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
        g.addColorStop(0, "#ffbe6738");
        g.addColorStop(1, "#ff9f3700");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 256, 256);
      });
      const glow = new T.Sprite(
        new T.SpriteMaterial({
          map: halo,
          blending: T.AdditiveBlending,
          depthWrite: false,
        }),
      );
      glow.scale.set(0.48, 0.41, 1);
      glow.position.set(x, y, z + 0.24);
      scene.add(glow);
    } else {
      shade.material.dispose();
      shade.material = gold;
      oldShade = shade;
      ceilingLight = lamp;
    }
  }
  const shelves = new T.InstancedMesh(
    new T.BoxGeometry(),
    mat(0xffffff),
    boxes.length,
  );
  obj.rotation.set(0, 0, 0);
  boxes.forEach(({ x, y, z, w, h, d, color, yaw }, i) => {
    obj.rotation.y = yaw;
    obj.position.set(x, y, z);
    obj.scale.set(w, h, d);
    obj.updateMatrix();
    shelves.setMatrixAt(i, obj.matrix);
    shelves.setColorAt(i, new T.Color(color));
  });
  scene.add(shelves);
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
  mesh(new T.BoxGeometry(2.55, 0.88, 0.25), wood, 2.85, -0.84, -2.68);
  scene.fog = new T.FogExp2(0x0a0809, 0.128);
  const staticRoom = scene.children
    .slice(roomStart)
    .filter((o) => !chairs.includes(o) && o !== oldShade);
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
  let pendant;
  return {
    felt,
    showPendant(visible) {
      if (pendant) pendant.visible = visible;
    },
    installCase(box) {
      box.position.copy(sideTableTop);
      box.position.x += 0.085;
      box.position.z += 0.211;
      box.rotation.y = -0.19;
      scene.add(box);
      const contact = mesh(
        new T.PlaneGeometry(0.37, 0.27),
        shade,
        box.position.x,
        box.position.y + 0.001,
        box.position.z,
      );
      contact.rotation.set(-Math.PI / 2, box.rotation.y, 0, "YXZ");
      redraw();
    },
    async optimizeFallback(tableLoaded) {
      const nodes = tableLoaded ? chairs : [...staticRoom, ...chairs, fallback];
      try {
        await batchFallback(nodes, scene);
        redraw();
      } catch (error) {
        console.warn("Keeping original room meshes", error);
      }
    },
    install(asset, square) {
      // The square baize carries its own rounded-corner contact shading.
      shadeCloth.visible = !square;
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
    installSalon(asset, { chair, lamp, feet, coffee }) {
      // Seat markers are at the backrest. The chair origin is on the carpet.
      const floorY = carpet.position.y + 0.01;
      const contacts = new T.InstancedMesh(
        new T.PlaneGeometry(0.198, 0.16),
        shade,
        feet.length * 3,
      );
      const footMatrix = new T.Matrix4().makeRotationX(-Math.PI / 2);
      let slot = 0;
      for (const [i, index] of [2, 3, 1].entries()) {
        const anchor = asset.seats[index];
        const copy = chair.clone();
        copy.position.copy(anchor.pos);
        copy.position.y = floorY;
        copy.rotation.y = anchor.yaw;
        copy.name = "Chair_" + index;
        scene.add(copy);
        for (const foot of feet) {
          const pos = copy.localToWorld(foot.clone());
          footMatrix.setPosition(pos.x, floorY + 0.002, pos.z);
          contacts.setMatrixAt(slot++, footMatrix);
        }
        chairs[i].removeFromParent();
      }
      const stale = new Set();
      for (const copy of chairs)
        copy.traverse((o) => {
          if (o.geometry) stale.add(o.geometry);
          if (o.isInstancedMesh) o.dispose();
          if (o.material && ![wood, hide, gold].includes(o.material))
            stale.add(o.material);
        });
      stale.forEach((item) => item.dispose());
      chairs.length = 0;
      oldShade.removeFromParent();
      oldShade.geometry.dispose();
      // Centre the fixture over the table. The key light is offset for modelling.
      lamp.position.set(0, asset.light.pos.y, 0);
      ceilingLight.position.copy(lamp.position);
      ceilingLight.position.y += 0.07;
      ceilingLight.intensity = 1.45;
      shadeGlass(lamp);
      pendant = lamp;
      pendant.visible = false;
      coffee.position.copy(sideTableTop);
      coffee.position.x -= 0.18;
      coffee.position.z += 0.15;
      asset.coffee = coffee.position.clone();
      mesh(
        new T.PlaneGeometry(0.26, 0.25),
        shade,
        coffee.position.x,
        coffee.position.y + 0.001,
        coffee.position.z,
      ).rotation.x = -Math.PI / 2;
      scene.add(contacts, lamp, coffee);
      redraw();
    },
  };
}
