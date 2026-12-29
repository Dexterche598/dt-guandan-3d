// Native entry for Node and Workers without the Vite build.
import { icon, cloth as palette, suitsOrder } from "./kit.js";
export function mountLobby(home) {
  const $ = (id) => document.getElementById(id);
  home
    .querySelectorAll("[data-icon]")
    .forEach((el) => (el.innerHTML = icon(el.dataset.icon)));
  const tour = document.getElementById("tour");
  const visit = document.getElementById("visit");
  const exit = document.getElementById("backHome");
  const views = tour.querySelectorAll("[data-view]");

  let redraw,
    active = false;
  function show(view) {
    active = !!view;
    tour.hidden = !view;
    home.classList.toggle("touring", !!view);
    for (const button of views)
      button.setAttribute("aria-pressed", String(button.dataset.view === view));
    redraw?.(view);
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

  return {
    theme(value) {
      for (const el of home.querySelectorAll(".index"))
        el.innerHTML = "A" + icon(value);
      $("signature").textContent = palette[value];
      home.querySelector(".second span").innerHTML =
        "K" + icon(value === 1 ? 0 : 1);
      $("themes").innerHTML = suitsOrder
        .map(
          (s) =>
            '<button class="theme suit' +
            s +
            '" aria-pressed="' +
            (value === s) +
            '" data-action="theme:' +
            s +
            '">' +
            "<i>" +
            icon(s) +
            "</i>" +
            icon(s) +
            "<span>" +
            palette[s] +
            "</span></button>",
        )
        .join("");
    },
    busy(flag) {
      for (const el of home.querySelectorAll("#create,#join,#visit"))
        el.disabled = flag;
    },
    enable(on) {
      visit.hidden = !on;
      if (!on && active) show(null);
    },
    onView(listener) {
      redraw = listener;
      return () => {
        redraw = undefined;
      };
    },
  };
}
