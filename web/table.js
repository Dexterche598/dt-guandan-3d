import * as T from "./three-module.js";
import {
  sheet,
  printCard,
  reverse,
  paperMaterial,
  contactShadows,
} from "./paper.js";
import { optics } from "./optics.js";
import { club } from "./club.js";
import { loadFurniture, walnut } from "./furniture.js";
import { roomTour } from "./tour.js";
import { release } from "./release.js";

const radians = T.MathUtils.degToRad;
const V = T.Vector3,
  pi = Math.PI;
const clamp = T.MathUtils.clamp;
const plane = new T.Plane(new V(0, 1, 0), 0);
const ray = new T.Raycaster();

export function createTable(room, pref, relayout, lobby, progress = () => {}) {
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
  const measure = sessionStorage.dtMetrics === "1";
  if (measure) renderer.info.autoReset = false;
  const world = new T.Scene(),
    camera = new T.PerspectiveCamera(45, 1, 0.035, 15);
  // The player's fan lives in eye space so changing the table lens never
  // shrinks hit targets. Both passes have perspective, geometry and lights.
  const fan = new T.Scene(),
    eye = new T.PerspectiveCamera(38, 1, 1, 10000);
  const key = new T.DirectionalLight(0xfff0d8, 2.08);
  key.castShadow = true;
  key.shadow.mapSize.setScalar(small ? 1024 : 2048);
  key.shadow.radius = 5;
  key.shadow.intensity = 0.72;
  key.shadow.bias = -0.00015;
  key.shadow.normalBias = 0.3;
  const fill = new T.DirectionalLight(0xc5deff, 0.82);
  fill.position.set(-1, 0.58, 0.22);
  fan.add(
    key,
    key.target,
    fill,
    new T.HemisphereLight(0xfff9f0, 0xc6a787, 0.85),
  );
  const backPrint = reverse();
  const back = paperMaterial(backPrint, backPrint);
  const flat = sheet(0.014),
    curves = [sheet(0.86), sheet(0.94), sheet(1.03), sheet(0.32)];
  const shadeFan = contactShadows(fan, curves[0], 27);
  // Include the outgoing trick and the anonymous rack backs.
  const shadeTable = contactShadows(world, flat, 108 + 12);
  const prints = new Map(),
    actors = new Map();
  let w = 0,
    h = 0,
    f = 0,
    frame = 0,
    hover = null,
    current,
    enabled = true;
  const background = optics(renderer, world, camera, small);
  let viewKey = "",
    quality;
  let furniture,
    disposed = false;
  const events = new AbortController();
  let restore = false,
    instant = false,
    start = 0;
  const interior = club(
    world,
    () => {
      background.refresh();
      invalidate();
    },
    small,
  );
  document.body.prepend(canvas);
  const tour = roomTour(() => update(current), lobby);
  canvas.dataset.furniture = "loading";
  canvas.dataset.salon = "loading";
  progress("walnut");
  const square = pref.shape === "square";
  loadFurniture(square ? { ...walnut, url: "/art/square.glb" } : walnut).then(
    (asset) => {
      if (disposed) return release(asset.root, ...asset.racks);
      interior.install(asset, square);
      furniture = asset;
      viewKey = "";
      canvas.dataset.furniture = square ? "square" : "walnut";
      progress("salon");
      update(current);
      asset
        .loadSalon()
        .then((salon) => {
          if (disposed) return release(salon.chair, salon.lamp, salon.coffee);
          interior.installSalon(asset, salon);
          canvas.dataset.case = "loading";
          progress("case");
          asset
            .loadCase()
            .then((box) => {
              if (disposed) return release(box);
              interior.installCase(box);
              canvas.dataset.case = "ready";
              progress("ready");
            })
            .catch((error) => {
              if (disposed) return;
              canvas.dataset.case = "fallback";
              progress("caseFailed");
              console.warn("Optional card case unavailable", error);
            });
          canvas.dataset.salon = "ready";
          tour.enable(enabled);
          update(current);
        })
        .catch(async (error) => {
          if (disposed) return;
          await interior.optimizeFallback(true);
          if (disposed) return;
          progress("salonFailed");
          canvas.dataset.salon = "fallback";
          console.warn("Using procedural seating", error);
        });
    },
    async (error) => {
      if (disposed) return;
      await interior.optimizeFallback(false);
      if (disposed) return;
      canvas.dataset.furniture = "fallback";
      progress("tableFailed");
      canvas.dataset.salon = "fallback";
      console.warn("Using procedural table", error);
    },
  );
  canvas.addEventListener(
    "webglcontextlost",
    (e) => {
      e.preventDefault();
      enabled = false;
      progress("lost");
      tour.enable(false);
      document.body.classList.remove("spatial");
      relayout();
    },
    { signal: events.signal },
  );
  canvas.addEventListener(
    "webglcontextrestored",
    () => {
      enabled = true;
      progress("restored");
      restore = true;
      tour.enable(canvas.dataset.salon === "ready");
      background.refresh();
      relayout();
    },
    { signal: events.signal },
  );
  function invalidate() {
    if (!frame && enabled) frame = requestAnimationFrame(render);
  }
  function render(now) {
    frame = 0;
    if (!enabled) return;
    if (measure) renderer.info.reset();
    let flying = false;
    for (const [id, a] of actors) {
      const { mesh, from, to, begin, duration, flip, exit, arc } = a;
      if (a.resting) continue;
      if (mesh.parent === world) background.refresh();
      const t = duration ? clamp((now - begin) / duration, 0, 1) : 1;
      if (!exit && id.startsWith("last") && t < 0.65) flying = true;
      if (exit && t === 1) {
        mesh.removeFromParent();
        actors.delete(id);
        continue;
      }
      const u = flip ? t * t * (3 - 2 * t) : 1 - (1 - t) ** 3;
      mesh.visible = !flip || now >= begin || !duration;
      mesh.position.lerpVectors(from.pos, to.pos, u);
      const lift = 16 * t * t * (1 - t) ** 2;
      mesh.position.y += arc * lift;
      if (a.bridge) mesh.position.z += a.bridge * lift;
      mesh.quaternion.slerpQuaternions(from.q, to.q, u);
      if (flip) mesh.rotateY(pi * (1 - u));
      mesh.scale.setScalar(T.MathUtils.lerp(from.size, to.size, u));
      if (mesh.morphTargetInfluences) {
        const spring = duration ? Math.sin(Math.PI * t) * (1 - t) : 0;
        mesh.morphTargetInfluences[0] =
          T.MathUtils.lerp(from.flex, to.flex, u) +
          spring * (flip ? 0.72 : 0.21);
      }
      if (t < 1) invalidate();
      else a.resting = true;
    }
    room.classList.toggle("flying", flying);
    shadeTable(actors);
    shadeFan(actors);
    background.draw(tour.active);
    if (fan.children.length) {
      renderer.clearDepth();
      renderer.render(fan, eye);
    }
    if (measure)
      canvas.dispatchEvent(
        new CustomEvent("tableframe", {
          detail: {
            time: now,
            calls: renderer.info.render.calls,
            triangles: renderer.info.render.triangles,
            geometries: renderer.info.memory.geometries,
            textures: renderer.info.memory.textures,
          },
        }),
      );
  }
  function lens() {
    if (w !== innerWidth || h !== innerHeight || quality !== pref.quality) {
      quality = pref.quality;
      renderer.shadowMap.enabled = quality !== 0;
      background.setQuality(quality);
      w = innerWidth;
      h = innerHeight;
      renderer.setPixelRatio(
        Math.min(
          devicePixelRatio,
          quality === 0 ? 1 : small ? 1.5 : 2,
          Math.sqrt(
            ([1550000, 3300000, 6000000][quality] ?? 3300000) / (w * h),
          ),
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
      key.position.set(extent * 1.05, extent * 0.86, extent * 1.36);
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
    const next = [
      w,
      h,
      quality,
      room.hidden,
      tour.version,
      pref.pitch,
      pref.yaw,
      pref.distance,
      pref.lens,
      pref.theme,
    ].join(":");
    if (viewKey === next) return;
    viewKey = next;
    background.refresh();
    const lobby = room.hidden;
    const base = furniture?.camera;
    const pitch = lobby
      ? radians(18)
      : base
        ? Math.asin(base.pos.y / base.pos.length()) + radians(pref.pitch - 38)
        : radians(pref.pitch);
    const yaw = radians(lobby ? -12 : pref.yaw) + (base?.yaw ?? 0),
      distance = lobby
        ? 2.18
        : base
          ? (base.pos.length() * pref.distance) / 184
          : pref.distance / 100;
    world.getObjectByName("stamp").visible = !lobby && !furniture;
    key.target.position.y = lobby ? 0 : -h * 0.34;
    camera.aspect = w / h;
    camera.fov = lobby ? 43 : (base?.fov ?? 45) + pref.lens - 45;
    const horizontal = Math.cos(pitch) * distance;
    camera.position.set(
      horizontal * Math.sin(yaw),
      distance * Math.sin(pitch),
      horizontal * Math.cos(yaw),
    );
    camera.lookAt(0, 0, 0);
    // Optical shift reserves the lower part of the frame for the fan.
    camera.setViewOffset(w, h, 0, h * (w < h ? 0.065 : 0.066), w, h);
    // Looking down from a raised match camera can put the lamp in the lens.
    interior.showPendant(tour.active);
    if (tour.active) tour.position(camera, furniture);
    camera.updateMatrixWorld();
    interior.felt.color.set(
      [0x155946, 0x842c45, 0x2a6084, 0x674967][pref.theme],
    );
  }
  function tablePoint(x, y) {
    ray.setFromCamera(new T.Vector2(x, y), camera);
    const p = ray.ray.intersectPlane(plane, new V());
    const limit = furniture ? furniture.radius * 0.87 : 0.89;
    return p ? p.clampLength(0, limit) : new V(0, 0, -limit);
  }
  function pose(mesh) {
    return {
      pos: mesh.position.clone(),
      q: mesh.quaternion.clone(),
      size: mesh.scale.x,
      flex: mesh.morphTargetInfluences?.[0] || 0,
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
    bridge = 0,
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
      a.to.flex === to.flex &&
      (!instant || a.resting)
    )
      return;
    Object.assign(a, {
      resting: false,
      from: pose(mesh),
      to,
      begin: start + delay,
      duration: instant ? 0 : duration,
      bridge,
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
          paperMaterial(
            printCard(c, level, band, eligible, slim, covered),
            backPrint,
          ),
        );
      face = prints.get(print);
    }
    const mesh = actors.get(id)?.mesh || new T.Mesh(geo, face);
    mesh.geometry = geo;
    if (geo === flat && mesh.material !== face) background.refresh();
    mesh.material = face;
    mesh.castShadow = mesh.receiveShadow = true;
    const parent = geo === flat ? world : fan;
    if (mesh.parent !== parent) parent.add(mesh);
    return mesh;
  }
  function tableCard(
    id,
    c,
    x,
    z,
    y,
    angle,
    size,
    origin,
    level,
    tilt = -pi / 2,
  ) {
    const mesh = paper(id, flat, c, level);
    const q = new T.Quaternion().setFromEuler(
      new T.Euler(tilt, angle, 0, "YXZ"),
    );
    const pos = new V(x, y, z).add(
      new V(-0.37, 0.54, 0).applyQuaternion(q).multiplyScalar(size),
    );
    const to = { pos, q, size };
    const launch = origin && !actors.has(id);
    target(id, mesh, to, origin || to, launch ? 340 : 0, launch ? 0.115 : 0);
  }

  function preview() {
    const portrait = w <= h;
    const centerX = portrait ? 0 : w * 0.208;
    const centerY = portrait ? h * 0.205 : h * 0.035;
    const span = portrait
      ? Math.min(w * 0.416, h * 0.217)
      : Math.min(w * 0.235, h * 0.358);
    for (let j = 0; j < 4; j++) {
      const suit = (pref.theme + 3 - j) % 4;
      const id = "sample" + j,
        mesh = paper(id, curves[0], 48 + suit, -1);
      const angle = 0.54 - 0.315 * j;
      const z = (j - 1.5) * span * 0.107;
      const size = span * (1 - z / f);
      const q = new T.Quaternion().setFromEuler(
        new T.Euler(-0.24, 0.18 - 0.05 * j, angle, "ZXY"),
      );
      const pos = new V(
        centerX * (1 - z / f),
        centerY * (1 - z / f) - span * 0.43,
        z,
      );
      pos.add(new V(-0.37, 1.01, 0).applyQuaternion(q).multiplyScalar(size));
      const to = { pos, q, size, flex: 0 };
      const origin = {
        pos: new V(centerX - span * 0.4, centerY + span * 0.4, z),
        size,
        q: new T.Quaternion(),
      };
      target(id, mesh, to, origin, 520, span * 0.04, false, 35 * j);
    }
  }
  function update(state) {
    // Only a witnessed transition from the waiting table is a new deal.
    const dealing =
      current && !(current.game?.turn >= 0) && state?.game?.turn >= 0;
    instant = !pref.motion || restore || (!current && !!state);
    restore = false;
    start = performance.now();
    current = state;
    if (!enabled) return;
    document.body.classList.add("spatial");
    lens();
    for (const a of actors.values()) a.used = false;
    if (room.hidden && !tour.active) preview();
    const g = state?.game,
      active = g && g.turn >= 0;
    const seats = furniture
      ? furniture.hands.map(({ pos }, index) => {
          // Keep racks near their authored seats, sliding inward when the lens
          // or portrait crop would put a card outside the visible play surface.
          const p = pos.clone().applyAxisAngle(world.up, radians(pref.yaw));
          const ndc = p.clone().project(camera);
          const side = index % 2;
          const x = side
            ? Math.sign(ndc.x) * clamp(Math.abs(ndc.x), 0.52, 0.74)
            : 0;
          const y = side
            ? w <= h
              ? 0.37
              : clamp(ndc.y, 0.28, 0.34)
            : index === 2
              ? clamp(ndc.y, w <= h ? 0.56 : 0.38, 0.58)
              : -0.62;
          return tablePoint(x, y).clampLength(0, furniture.radius * 0.8);
        })
      : [
          tablePoint(0, -0.61),
          tablePoint(0.78, 0.31),
          tablePoint(0, w < h ? 0.59 : 0.55),
          tablePoint(-0.78, 0.31),
        ];
    const scale =
      Math.min(1, (w / h) * 1.12) *
      Math.min(1.32, (Math.tan(radians(pref.lens / 2)) * pref.distance) / 85);
    if (furniture) {
      const visible = active
        ? state.players
            .map((_, i) => i)
            .filter((i) => i !== state.me && !g.order.includes(i))
            .map((i) => (i - Math.max(state.me, 0) + 4) % 4)
        : [];
      furniture.racks.forEach((rack, index) => {
        const show = visible.includes(index);
        if (show !== rack.visible) background.refresh();
        rack.visible = show;
        if (!show) return;
        rack.position.copy(seats[index]);
        rack.position.y = 0.0008;
        rack.rotation.y = furniture.hands[index].yaw + radians(pref.yaw);
        rack.scale.setScalar(furniture.unit * scale);
      });
    }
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
          rack = furniture?.racks[index],
          angle =
            rack?.rotation.y ?? (-index * pi) / 2 + radians(pref.yaw) * 0.68;
        const count = Math.min(3, g.remaining[i] ?? 3);
        for (let j = 0; j < count; j++) {
          const dx = (j - (count - 1) / 2) * 0.054 * scale;
          const dz = rack ? (0.002 * (j - 1) - 0.026) * scale : 0;
          tableCard(
            "seat" + index + "-" + j,
            null,
            p.x + dx * Math.cos(angle) + dz * Math.sin(angle),
            p.z - dx * Math.sin(angle) + dz * Math.cos(angle),
            rack ? 0.084 * scale : 0.003 + 0.002 * j,
            rack ? angle : angle + 0.15 * (1 - j),
            (rack ? 0.108 : 0.123) * scale,
            null,
            g.level,
            rack ? -0.35 : -pi / 2,
          );
        }
      });
      if (g.last) {
        const ids = g.last.cards,
          n = ids.length;
        const size = Math.min(0.188, 1.14 / (1 + 0.39 * (n - 1))) * scale;
        const area =
          furniture?.plays[(g.last.seat - Math.max(0, state.me) + 4) % 4];
        const yaw =
          radians(pref.yaw) * 0.7 + (area ? 0.045 * Math.sin(area.yaw) : 0);
        ids.forEach((c, i) => {
          const prev = actors.get("hand" + c);
          const offset = i - (n - 1) / 2;
          const p =
            seats[(g.last.seat - Math.max(0, state.me) + 4) % 4].clone();
          const origin = {
            pos: p,
            q: new T.Quaternion().setFromEuler(new T.Euler(-0.88, yaw, 0.26)),
            size: size * 0.75,
          };
          if (prev && g.last.seat === state.me) {
            // Match the exposed index and its projected width in both lenses.
            const source = prev.mesh;
            const ndc = source.position.clone().project(eye);
            const depth = 0.58;
            ray.setFromCamera(ndc, camera);
            const forward = camera.getWorldDirection(new V());
            ray.ray.at(depth / ray.ray.direction.dot(forward), p);
            origin.q.multiplyQuaternions(camera.quaternion, source.quaternion);
            origin.size =
              (((source.scale.x * f) / (f - source.position.z)) *
                2 *
                depth *
                Math.tan(radians(camera.fov / 2))) /
              h;
          }
          tableCard(
            "last" + c,
            c,
            (area?.pos.x ?? 0) + offset * size * 0.41 * Math.cos(yaw),
            (area?.pos.z ?? 0) -
              offset * size * 0.41 * Math.sin(yaw) +
              Math.sin(i * 5) * 0.008,
            0.002 + i * size * 0.013,
            yaw - 0.1 * Math.sin(i * 13 + 1) - offset * 0.025,
            size,
            origin,
            g.level,
          );
        });
      }
    }
    const hand = !room.hidden && room.querySelector(".hand");
    if (hand && active && state.me >= 0) {
      const rows = [...hand.children];
      let ordinal = 0;
      rows.forEach((row, k) => {
        const cards = [...row.children],
          n = cards.length,
          lone = g.hand.length === 1,
          both = rows.length > 1,
          portrait = w <= h;
        const available = w * (portrait ? 0.955 : w / h < 1.4 ? 0.7 : 0.655);
        const size = Math.min(
          (lone ? 0.205 : both ? 0.223 : 0.262) * h,
          available / (1 + 0.316 * (n - 1)),
          w * 0.235,
        );
        const gap = Math.min(
          0.385 * size,
          (available - size) / Math.max(1, n - 1),
        );
        const slim = gap < 0.34 * size && size > 92;
        const span = gap * (n - 1);
        const top = lone
          ? h * 0.956 - size * 1.28
          : portrait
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
          const lift = up ? 0.2 : over ? 0.082 : 0;
          const x = (w - span) / 2 + gap * i - size * 0.35;
          const y =
            top +
            size *
              (ratio * ratio * (both ? 0.29 : 0.41) +
                Math.sin(c * 71) * 0.014 -
                lift);
          // Leave space for the raised corner to curl behind its neighbour.
          const z = size * ((i - n * 0.5) * 0.066 + k * 0.72 - lift * 0.105);
          const factor = 1 - z / f;
          const pos = new V((x - w / 2) * factor, (h / 2 - y) * factor, z);
          const q = new T.Quaternion().setFromEuler(
            new T.Euler(
              (lone ? -0.14 : -0.27) + 0.016 * Math.cos(c * 3) + lift * 0.52,
              (lone ? 0.075 : 0.213) - 0.075 * ratio + 0.012 * Math.sin(c * 13),
              -a + 0.019 * Math.cos(c * 71),
              "ZXY",
            ),
          );
          const id = "hand" + c,
            mesh = paper(
              id,
              curves[lone ? 3 : c % 3],
              c,
              g.level,
              el.style.getPropertyValue("--band"),
              el.classList.contains("allowed"),
              slim,
              i !== n - 1,
            );
          const previous = actors.get(id);
          const fresh = !previous && !!dealing && !instant;
          const travel = previous ? previous.to.pos.distanceTo(pos) / size : 0;
          const shift = travel > 0.32 ? Math.min(1, travel / 3) : 0;
          const to = {
            pos,
            q,
            size: size * factor,
            flex: up ? 0.72 : over ? 0.36 : 0,
          };
          const deal = furniture?.hands[0].pos.clone().project(camera);
          const origin = {
            pos: new V(
              0,
              h * (deal ? clamp(deal.y / 2, -0.35, 0.08) : 0.08),
              -f * 0.24,
            ),
            q: new T.Quaternion(),
            size: size * 0.39,
          };
          target(
            id,
            mesh,
            to,
            origin,
            fresh ? 408 : previous ? 158 + 120 * shift : 0,
            fresh ? h * 0.094 : shift * size * (0.08 + 0.06 * (c % 3)),
            fresh,
            fresh ? ordinal * 16 : 0,
            shift * size * (0.1 + (c % 5) * 0.048),
          );
          ordinal++;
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
      if (a.used || (a.exit && !room.hidden && !instant)) continue;
      if (!room.hidden && id.startsWith("last") && !instant) {
        const to = pose(a.mesh);
        to.pos.set(-1.45, 0.03, -0.1);
        to.q.multiply(
          new T.Quaternion().setFromAxisAngle(new V(0, 0, 1), -0.46),
        );
        target(id, a.mesh, to, to, 295, 0.065);
        a.exit = true;
      } else {
        if (a.mesh.parent === world) background.refresh();
        a.mesh.removeFromParent();
        actors.delete(id);
      }
    }
    const used = new Set([...actors.values()].map((a) => a.mesh.material));
    for (const [id, m] of prints)
      if (!used.has(m)) {
        m.map.dispose();
        m.dispose();
        prints.delete(id);
      }
    invalidate();
  }
  function hit(e) {
    if (!enabled || !fan.children.length || room.hidden || e.clientY < h * 0.33)
      return;
    ray.setFromCamera(
      new T.Vector2((e.clientX / w) * 2 - 1, 1 - (e.clientY / h) * 2),
      eye,
    );
    return ray
      .intersectObjects(fan.children, false)
      .find((hit) => hit.object.visible)?.object.userData.button;
  }
  function highlight(button) {
    const next = button ? +button.dataset.card : null;
    if (hover !== next) {
      hover = next;
      update(current);
    }
  }
  return {
    dispose() {
      if (disposed) return;
      disposed = true;
      enabled = false;
      events.abort();
      cancelAnimationFrame(frame);
      tour.dispose();
      background.dispose();
      release(world, fan, flat, ...curves, back, backPrint, ...prints.values());
      actors.clear();
      prints.clear();
      world.clear();
      fan.clear();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
      document.body.classList.remove("spatial");
      room.classList.remove("flying");
      room.style.removeProperty("--tools-y");
      for (const side of room.querySelectorAll(".east,.west"))
        side.style.removeProperty("left");
    },
    restore() {
      restore = true;
    },
    update,
    hit,
    highlight,
    get enabled() {
      return enabled;
    },
  };
}
