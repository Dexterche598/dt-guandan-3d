import * as T from "./three-module.js";
import { sheet, printCard, reverse } from "./paper.js";
import { club } from "./club.js";

const radians = T.MathUtils.degToRad;
const V = T.Vector3,
  pi = Math.PI;
const clamp = T.MathUtils.clamp;
const plane = new T.Plane(new V(0, 1, 0), 0);
const ray = new T.Raycaster();

export function createTable(room, pref, relayout) {
  const canvas = document.createElement("canvas");
  canvas.id = "table";
  canvas.setAttribute("aria-hidden", "true");
  const small = matchMedia("(pointer: coarse)").matches || innerWidth < 900;
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.autoClear = false;
  const world = new T.Scene(),
    camera = new T.PerspectiveCamera(45, 1, 0.035, 15);
  // The player's fan lives in eye space so changing the table lens never
  // shrinks hit targets. Both passes have perspective, geometry and lights.
  const fan = new T.Scene(),
    eye = new T.PerspectiveCamera(38, 1, 1, 10000);
  const key = new T.DirectionalLight(0xfff2de, 1.52);
  key.castShadow = true;
  key.shadow.mapSize.setScalar(small ? 1024 : 2048);
  key.shadow.radius = 3.6;
  key.shadow.bias = -0.00015;
  key.shadow.normalBias = 0.3;
  const fill = new T.DirectionalLight(0xc5deff, 0.44);
  fill.position.set(-1, 0.4, 0.35);
  fan.add(
    key,
    key.target,
    fill,
    new T.HemisphereLight(0xfff8ea, 0xf6d4b1, 1.04),
  );
  const edge = new T.MeshStandardMaterial({ color: 0xcfb997, roughness: 0.84 });
  const back = new T.MeshStandardMaterial({ map: reverse(), roughness: 0.57 });
  const flat = sheet(0.014),
    curves = [sheet(0.69), sheet(0.8), sheet(0.92)];
  const prints = new Map(),
    actors = new Map();
  let w = 0,
    h = 0,
    f = 0,
    frame = 0,
    hover = null,
    current,
    enabled = true;
  const felt = club(world, invalidate, small);
  document.body.insertBefore(canvas, room);
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    enabled = false;
    document.body.classList.remove("spatial");
    relayout();
  });
  canvas.addEventListener("webglcontextrestored", () => {
    enabled = true;
    relayout();
  });
  function invalidate() {
    if (!frame && enabled) frame = requestAnimationFrame(render);
  }
  function render(now) {
    frame = 0;
    if (!enabled || room.hidden) return;
    for (const [id, a] of actors) {
      const { mesh, from, to, begin, duration, flip, exit, arc } = a;
      const t = duration ? clamp((now - begin) / duration, 0, 1) : 1;
      if (exit && t === 1) {
        mesh.removeFromParent();
        actors.delete(id);
        continue;
      }
      const u = 1 - (1 - t) ** 3;
      mesh.position.lerpVectors(from.pos, to.pos, u);
      mesh.position.y += arc * Math.sin(pi * t);
      mesh.quaternion.slerpQuaternions(from.q, to.q, u);
      if (flip) mesh.rotateY(pi * (1 - u));
      mesh.scale.setScalar(T.MathUtils.lerp(from.size, to.size, u));
      if (t < 1) invalidate();
    }
    renderer.clear();
    renderer.render(world, camera);
    if (actors.size) {
      renderer.clearDepth();
      renderer.render(fan, eye);
    }
  }
  function lens() {
    if (w !== innerWidth || h !== innerHeight) {
      w = innerWidth;
      h = innerHeight;
      renderer.setPixelRatio(
        Math.min(
          devicePixelRatio,
          small ? 1.5 : 2,
          Math.sqrt(3300000 / (w * h)),
        ),
      );
      renderer.setSize(w, h, false);
      f = Math.max(h * 1.32, w * 0.87);
      eye.position.z = f;
      eye.fov = T.MathUtils.radToDeg(2 * Math.atan(h / (2 * f)));
      eye.aspect = w / h;
      eye.far = f * 4;
      eye.updateProjectionMatrix();
      eye.updateMatrixWorld();
      const extent = Math.max(w * 0.62, h * 0.56);
      key.position.set(extent * 1.05, extent * 0.66, extent * 1.45);
      key.target.position.set(0, -h * 0.34, 0);
      Object.assign(key.shadow.camera, {
        left: -extent,
        right: extent,
        top: -extent,
        bottom: extent,
        near: 0.1,
        far: extent * 4,
      });
      key.shadow.camera.updateProjectionMatrix();
    }
    const pitch = radians(pref.pitch),
      yaw = radians(pref.yaw),
      distance = pref.distance / 100;
    camera.aspect = w / h;
    camera.fov = pref.lens;
    const horizontal = Math.cos(pitch) * distance;
    camera.position.set(
      horizontal * Math.sin(yaw),
      distance * Math.sin(pitch),
      horizontal * Math.cos(yaw),
    );
    camera.lookAt(0, 0, 0);
    // Optical shift reserves the lower part of the frame for the fan.
    camera.setViewOffset(w, h, 0, h * (w < h ? 0.065 : 0.066), w, h);
    camera.updateMatrixWorld();
    felt.color.set([0x164a42, 0x672535, 0x244766, 0x473552][pref.theme]);
  }
  function tablePoint(x, y) {
    ray.setFromCamera(new T.Vector2(x, y), camera);
    const p = ray.ray.intersectPlane(plane, new V());
    return p ? p.clampLength(0, 0.89) : new V(0, 0, -0.86);
  }
  function pose(mesh) {
    return {
      pos: mesh.position.clone(),
      q: mesh.quaternion.clone(),
      size: mesh.scale.x,
    };
  }
  function target(
    id,
    mesh,
    to,
    origin,
    duration,
    arc = 0,
    flip = false,
    delay = 0,
  ) {
    let a = actors.get(id);
    if (!a) {
      a = { mesh };
      actors.set(id, a);
      mesh.position.copy(origin.pos);
      mesh.quaternion.copy(origin.q);
      mesh.scale.setScalar(origin.size);
    }
    a.used = true;
    if (
      !a.exit &&
      a.to &&
      a.to.pos.equals(to.pos) &&
      a.to.q.equals(to.q) &&
      a.to.size === to.size &&
      pref.motion
    )
      return;
    Object.assign(a, {
      from: pose(mesh),
      to,
      begin: performance.now() + delay,
      duration: pref.motion ? duration : 0,
      arc,
      flip,
      exit: false,
    });
  }
  function paper(
    id,
    geo,
    c,
    level,
    band = "",
    eligible = false,
    slim = false,
    covered = false,
  ) {
    const print = [c % 54, level, band, eligible, slim, covered].join("/");
    let face = back;
    if (c !== null) {
      if (!prints.has(print))
        prints.set(
          print,
          new T.MeshStandardMaterial({
            map: printCard(c, level, band, eligible, slim, covered),
            roughness: 0.72,
          }),
        );
      face = prints.get(print);
    }
    const mesh = actors.get(id)?.mesh || new T.Mesh(geo, [face, back, edge]);
    mesh.geometry = geo;
    mesh.material[0] = face;
    mesh.castShadow = mesh.receiveShadow = true;
    const parent = geo === flat ? world : fan;
    if (mesh.parent !== parent) parent.add(mesh);
    return mesh;
  }
  function tableCard(id, c, x, z, y, angle, size, origin, level) {
    const mesh = paper(id, flat, c, level);
    const q = new T.Quaternion().setFromEuler(
      new T.Euler(-pi / 2, angle, 0, "YXZ"),
    );
    const pos = new V(x, y, z).add(
      new V(-0.37, 0.54, 0).applyQuaternion(q).multiplyScalar(size),
    );
    const to = { pos, q, size };
    target(id, mesh, to, origin || to, origin ? 340 : 0, origin ? 0.145 : 0);
  }
  function update(state) {
    current = state;
    if (!enabled || !state || room.hidden) return;
    document.body.classList.add("spatial");
    lens();
    for (const a of actors.values()) a.used = false;
    const g = state.game,
      active = g && g.turn >= 0;
    const seats = [
      tablePoint(0, -0.61),
      tablePoint(0.78, 0.31),
      tablePoint(0, w < h ? 0.59 : 0.55),
      tablePoint(-0.78, 0.31),
    ];
    const scale =
      Math.min(1, (w / h) * 1.12) *
      Math.min(1.32, (Math.tan(radians(pref.lens / 2)) * pref.distance) / 85);
    if (active) {
      // Keep each label close to the projected seat when the camera pulls back.
      for (const [index, side] of [
        [1, "east"],
        [3, "west"],
      ]) {
        const x = seats[index].clone().project(camera).x;
        const label = room.querySelector("." + side);
        if (label)
          label.style.left =
            clamp(50 + 50 * x, w > h ? 11 : 16, w > h ? 89 : 84) + "%";
      }
      state.players.forEach((player, i) => {
        if (i === state.me || g.order.includes(i)) return;
        const index = (i - Math.max(state.me, 0) + 4) % 4;
        const p = seats[index],
          angle = (-index * pi) / 2 + radians(pref.yaw) * 0.68;
        const count = Math.min(3, g.remaining[i] ?? 3);
        for (let j = 0; j < count; j++) {
          const dx = (j - (count - 1) / 2) * 0.041 * scale;
          tableCard(
            "seat" + index + "-" + j,
            null,
            p.x + dx * Math.cos(angle),
            p.z - dx * Math.sin(angle),
            0.003 + 0.002 * j,
            angle + 0.15 * (1 - j),
            0.123 * scale,
            null,
            g.level,
          );
        }
      });
      if (g.last) {
        const ids = g.last.cards,
          n = ids.length;
        const size = Math.min(0.164, 1.05 / (1 + 0.39 * (n - 1))) * scale;
        const yaw = radians(pref.yaw) * 0.7;
        ids.forEach((c, i) => {
          const prev = actors.get("hand" + c);
          const offset = i - (n - 1) / 2;
          const p =
            seats[(g.last.seat - Math.max(0, state.me) + 4) % 4].clone();
          if (prev && state.me >= 0) {
            const ndc = prev.mesh.position.clone().project(eye);
            p.copy(tablePoint(ndc.x, ndc.y));
            p.y = 0.16;
          }
          const origin = {
            pos: p,
            q: new T.Quaternion().setFromEuler(new T.Euler(-0.88, yaw, 0.26)),
            size: size * 0.75,
          };
          tableCard(
            "last" + c,
            c,
            offset * size * 0.41 * Math.cos(yaw),
            -offset * size * 0.41 * Math.sin(yaw) + Math.sin(i * 5) * 0.008,
            0.003 + i * 0.0018,
            yaw - 0.1 * Math.sin(i * 13 + 1) - offset * 0.025,
            size,
            origin,
            g.level,
          );
        });
      }
    }
    const hand = room.querySelector(".hand");
    if (hand && active && state.me >= 0) {
      const rows = [...hand.children];
      rows.forEach((row, k) => {
        const cards = [...row.children],
          n = cards.length,
          both = rows.length > 1,
          portrait = w <= h;
        const available = w * (portrait ? 0.955 : w / h < 1.4 ? 0.7 : 0.655);
        const size = Math.min(
          (both ? 0.223 : 0.262) * h,
          available / (1 + 0.316 * (n - 1)),
          w * 0.235,
        );
        const gap = Math.min(
          0.385 * size,
          (available - size) / Math.max(1, n - 1),
        );
        const slim = gap < 0.34 * size;
        const span = gap * (n - 1);
        const top = portrait
          ? h * 0.994 - size * (both ? 2.12 - k * 0.96 : 1.36)
          : h * (both ? 0.624 + k * 0.2 : 0.676);
        row.style.setProperty("--gap", gap + "px");
        if (!k)
          room.style.setProperty(
            "--tools-y",
            Math.max(h * 0.21, h - top + size * 0.45) + "px",
          );
        cards.forEach((el, i) => {
          const c = +el.dataset.card,
            up = el.classList.contains("up"),
            over = hover === c;
          const ratio = (2 * i - n + 1) / Math.max(8, n - 1),
            a = ratio * (both ? 0.202 : 0.315);
          const lift = up ? 0.186 : over ? 0.084 : 0;
          const x = (w - span) / 2 + gap * i - size * 0.35;
          const y =
            top +
            size *
              (ratio * ratio * (both ? 0.29 : 0.41) +
                Math.sin(c * 71) * 0.014 -
                lift);
          const z = size * ((i - n * 0.5) * 0.032 + k * 0.61 + lift * 0.12);
          const factor = 1 - z / f;
          const pos = new V((x - w / 2) * factor, (h / 2 - y) * factor, z);
          const q = new T.Quaternion().setFromEuler(
            new T.Euler(
              -0.23 + 0.012 * Math.cos(c * 3) + lift * 0.24,
              0.225 - 0.05 * ratio + 0.012 * Math.sin(c * 13),
              -a + 0.019 * Math.cos(c * 71),
              "ZXY",
            ),
          );
          const id = "hand" + c,
            mesh = paper(
              id,
              curves[c % 3],
              c,
              g.level,
              el.style.getPropertyValue("--band"),
              el.classList.contains("allowed"),
              slim,
              i !== n - 1,
            );
          const fresh = !actors.has(id);
          const to = { pos, q, size: size * factor };
          const origin = {
            pos: new V(0, h * 0.08, -f * 0.24),
            q: new T.Quaternion(),
            size: size * 0.39,
          };
          target(
            id,
            mesh,
            to,
            origin,
            fresh ? 465 : 190,
            fresh ? h * 0.105 : 0,
            fresh,
            fresh ? (i + k * cards.length) * 16 : 0,
          );
          mesh.userData.button = el;
          // Mirror the exposed index with a keyboard-focusable, accessible hit target.
          Object.assign(el.style, {
            left: x - 0.13 * size + "px",
            top: y - 0.16 * size + "px",
            width: (i === n - 1 ? size : gap) + "px",
            height:
              Math.min(
                size * (both && k === 0 ? 0.81 : 1.32),
                h - y + 0.16 * size,
              ) + "px",
          });
        });
      });
    }
    for (const [id, a] of actors) {
      if (a.used || a.exit) continue;
      if (id.startsWith("last") && pref.motion) {
        const to = pose(a.mesh);
        to.pos.set(-1.45, 0.03, -0.1);
        to.q.multiply(
          new T.Quaternion().setFromAxisAngle(new V(0, 0, 1), -0.46),
        );
        target(id, a.mesh, to, to, 295, 0.065);
        a.exit = true;
      } else {
        a.mesh.removeFromParent();
        actors.delete(id);
      }
    }
    const used = new Set([...actors.values()].map((a) => a.mesh.material[0]));
    for (const [id, m] of prints)
      if (!used.has(m)) {
        m.map.dispose();
        m.dispose();
        prints.delete(id);
      }
    invalidate();
  }
  function hit(e) {
    if (!enabled || !fan.children.length || room.hidden) return;
    ray.setFromCamera(
      new T.Vector2((e.clientX / w) * 2 - 1, 1 - (e.clientY / h) * 2),
      eye,
    );
    return ray.intersectObjects(fan.children, false)[0]?.object.userData.button;
  }
  function highlight(button) {
    const next = button ? +button.dataset.card : null;
    if (hover !== next) {
      hover = next;
      update(current);
    }
  }
  return {
    update,
    hit,
    highlight,
    get enabled() {
      return enabled;
    },
  };
}
