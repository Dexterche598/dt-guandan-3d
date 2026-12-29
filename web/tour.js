import * as T from "./three-module.js";

// Use the main world and renderer. Orbit offsets are local to the gallery and
// never written to the player's match camera preferences.
export function roomTour(refresh) {
  const home = document.getElementById("home");
  const tour = document.getElementById("tour");
  const visit = document.getElementById("visit");
  const exit = document.getElementById("backHome");
  const views = tour.querySelectorAll("[data-view]");
  let preset,
    drag,
    version = 0,
    yaw = 0,
    pitch = 0,
    zoom = 1;
  const clamp = T.MathUtils.clamp;
  function redraw() {
    version++;
    refresh();
  }
  function show(view) {
    preset = view;
    drag = null;
    pitch = yaw = 0;
    zoom = 1;
    tour.hidden = !view;
    home.classList.toggle("touring", !!view);
    for (const button of views)
      button.setAttribute("aria-pressed", String(button.dataset.view === view));
    redraw();
  }
  visit.onclick = () => {
    show("room");
    exit.focus();
  };
  exit.onclick = () => {
    show(null);
    visit.focus();
  };
  for (const button of views) button.onclick = () => show(button.dataset.view);
  function onKey(e) {
    if (!preset) return;
    if (e.key === "Escape") exit.click();
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      yaw = clamp(yaw + (e.key === "ArrowLeft" ? -0.07 : 0.07), -0.36, 0.36);
      redraw();
    }
  }
  document.addEventListener("keydown", onKey);
  tour.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0 || e.target.closest("button")) return;
    e.preventDefault();
    tour.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw, pitch };
  };
  tour.onpointermove = (e) => {
    if (drag?.id !== e.pointerId) return;
    yaw = clamp(
      drag.yaw - ((e.clientX - drag.x) / innerWidth) * 1.4,
      -0.36,
      0.36,
    );
    pitch = clamp(
      drag.pitch + ((e.clientY - drag.y) / innerHeight) * 0.86,
      -0.14,
      0.28,
    );
    redraw();
  };
  tour.onlostpointercapture = () => {
    drag = null;
  };
  tour.onwheel = (e) => {
    e.preventDefault();
    zoom = clamp(zoom + Math.sign(e.deltaY) * 0.045, 0.74, 1.16);
    redraw();
  };
  return {
    dispose() {
      if (drag && tour.hasPointerCapture(drag.id))
        tour.releasePointerCapture(drag.id);
      document.removeEventListener("keydown", onKey);
      visit.onclick = exit.onclick = null;
      for (const button of views) button.onclick = null;
      tour.onpointerdown =
        tour.onpointermove =
        tour.onlostpointercapture =
        tour.onwheel =
          null;
      visit.hidden = tour.hidden = true;
      home.classList.remove("touring");
    },
    get active() {
      return !!preset;
    },
    get version() {
      return version;
    },
    enable(on) {
      visit.hidden = !on;
      if (!on && preset) show(null);
    },
    position(camera, asset) {
      const target = new T.Vector3();
      const arm = new T.Vector3();
      const portrait = camera.aspect < 1;
      if (preset === "seat") {
        target.copy(asset.seats[2].pos);
        target.z += 0.23;
        target.y = -0.12;
        arm.set(-1.11, 0.59, 0.83);
        camera.fov = portrait ? 74 : 58;
      } else if (preset === "side") {
        target.copy(asset.coffee);
        target.x += 0.11;
        target.y += 0.237;
        arm.set(-0.22, 0.37, 0.86);
        camera.fov = portrait ? 73 : 47;
      } else if (preset === "lamp") {
        target.set(0, asset.light.pos.y + 0.16, 0);
        arm.set(1, -0.52, 1.26);
        camera.fov = portrait ? 78 : 39;
      } else {
        target.set(0, 0.39, 0);
        arm.set(0.54, 0.47, 3.92);
        camera.fov = portrait ? 79 : 56;
      }
      const angles = new T.Spherical().setFromVector3(arm);
      angles.theta += yaw;
      angles.phi -= pitch;
      angles.radius *= zoom;
      camera.position.setFromSpherical(angles).add(target);
      camera.clearViewOffset();
      camera.lookAt(target);
      camera.updateProjectionMatrix();
    },
  };
}
