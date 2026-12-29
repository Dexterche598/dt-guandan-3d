import {
  icon,
  Card,
  button as btn,
  tool,
  esc,
  bands,
  cloth,
  faceArt,
  suitsOrder,
} from "./kit.js";
import { hints } from "./hints.js";
import { arrange } from "./strategy.js";
import { rank, ranks, shapes } from "./rules.js";
const $ = (id) => document.getElementById(id),
  panel = $("panel"),
  nick = $("nickname"),
  room = $("room"),
  home = $("home"),
  body = document.body;
let ws,
  state,
  key,
  retry = 0,
  timer,
  selected = [],
  options = [],
  noticeTimer,
  connected = false,
  dialog = "",
  startTime = 0,
  turnId = "",
  hintIndex = 0,
  drag,
  joining = false;
// Session-only skin. Room codes, identities and the wire format are shared.
const encore = sessionStorage.getItem("dtEncore") === "1";
const prefKey = encore ? "dtEncorePrefs" : "dtPrefs";
const palette = encore ? bands : cloth;
document.documentElement.classList.toggle("encore", encore);
const title = home.querySelector("h1");
let taps = [];
function switchSkin() {
  if (joining || !room.hidden) return;
  if (encore) sessionStorage.removeItem("dtEncore");
  else sessionStorage.setItem("dtEncore", "1");
  location.reload();
}
function tapTitle() {
  const now = performance.now();
  taps = taps.filter((t) => now - t < 3000);
  taps.push(now);
  if (taps.length === 5) switchSkin();
}
title.onclick = tapTitle;
title.onkeydown = (e) => {
  if (!e.repeat && (e.key === "Enter" || e.key === " ")) {
    e.preventDefault();
    tapTitle();
  }
};
if (encore) {
  home.querySelector(".switchLabel").textContent = "乐队主题";
  $("backToClub").hidden = false;
  $("backToClub").onclick = switchSkin;
}
const pref = {
  theme: 0,
  pitch: 32,
  yaw: 0,
  distance: 180,
  lens: 42,
  seconds: 30,
  rows: "auto",
  smart: false,
  motion: !matchMedia("(prefers-reduced-motion: reduce)").matches,
  ...JSON.parse(localStorage[prefKey] || "{}"),
};
nick.value = localStorage.dtName || "玩家";
nick.onchange = () => (localStorage.dtName = nick.value.trim());
const urlCode = new URLSearchParams(location.search).get("room") || "";
document
  .querySelectorAll("[data-icon]")
  .forEach((el) => (el.innerHTML = icon(el.dataset.icon)));

let table, loading;
function loadTable() {
  if (encore) return;
  if (!loading)
    loading = import("./table.js")
      .then(({ createTable }) => {
        table = createTable(room, pref, layout);
        layout();
      })
      .catch((e) => {
        console.warn("3D unavailable", e);
        note("无法启用 WebGL，已使用兼容牌桌");
      });
}
function theme() {
  body.dataset.theme = pref.theme;
  if (room.hidden) table?.update(null);
  body.classList.toggle("still", !pref.motion);
  for (const el of home.querySelectorAll(".index"))
    el.innerHTML = "A" + icon(pref.theme);
  $("signature").textContent = palette[pref.theme];
  home.querySelector(".second span").innerHTML =
    "K" + icon(pref.theme === 1 ? 0 : 1);
  $("themes").innerHTML = suitsOrder
    .map(
      (s) =>
        '<button class="theme suit' +
        s +
        '" aria-pressed="' +
        (pref.theme === s) +
        '" data-action="theme:' +
        s +
        '">' +
        "<i>" +
        (encore ? faceArt(s + "-q") : icon(s)) +
        "</i>" +
        icon(s) +
        "<span>" +
        palette[s] +
        "</span></button>",
    )
    .join("");
  localStorage[prefKey] = JSON.stringify(pref);
}
theme();
// Let the lobby paint and remain interactive even during shader compilation.
if (!encore) requestAnimationFrame(() => requestAnimationFrame(loadTable));
function note(s, tip = false) {
  $("notice").classList.toggle("sortTip", tip);
  $("notice").textContent = s;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => ($("notice").textContent = ""), 3000);
}
function send(t, data = {}) {
  if (ws?.readyState !== 1 || (!connected && t !== "join"))
    return note("连接尚未恢复");
  ws.send(JSON.stringify({ t, v: state?.v, ...data }));
}
function busy(flag) {
  joining = flag;
  for (const el of document.querySelectorAll("#create,#join,#enter,#watch"))
    el.disabled = flag;
}
function enter(code, watch = false) {
  if (!nick.value.trim()) {
    panel.close();
    nick.focus();
    return note("请输入昵称");
  }
  if (!/^\d{6}$/.test(code)) return note("请填写六位房间号");
  panel.close();
  loadTable();
  busy(true);
  key = code;
  localStorage.dtName = nick.value.trim();
  history.replaceState(null, "", "/?room=" + key);
  const idKey = "dt:" + key;
  const id = (localStorage[idKey] ??= Array.from(
    crypto.getRandomValues(new Uint8Array(16)),
    (v) => v.toString(16).padStart(2, "0"),
  ).join(""));
  function connect() {
    clearTimeout(timer);
    const socket = (ws = new WebSocket(
      location.origin.replace(/^http/, "ws") + "/ws/" + key,
    ));
    const deadline = setTimeout(() => {
      if (socket === ws && !connected) socket.close();
    }, 12000);
    socket.onopen = () => {
      if (socket === ws) send("join", { name: nick.value, id, watch });
    };
    socket.onmessage = (e) => {
      if (socket !== ws) return;
      const data = JSON.parse(e.data);
      if (data.error) {
        if (panel.open) panel.querySelector("output").textContent = data.error;
        else note(data.error);
        return;
      }
      clearTimeout(deadline);
      connected = true;
      busy(false);
      if (data.options) {
        if (state.v === data.v) {
          options = data.options;
          selected = data.cards;
          openPanel("options");
        }
        return;
      }
      const old = state;
      state = data;
      retry = 0;
      home.hidden = true;
      room.hidden = false;
      if (
        old?.v === state.v &&
        old?.me === data.me &&
        old.viewers.join("\n") === data.viewers.join("\n") &&
        old?.players.every((p, j) => p?.online === data.players[j]?.online)
      ) {
        updateChat();
        if ($("network")) $("network").innerHTML = network();
        refreshSelection();
        return;
      }
      if (dialog === "options") panel.close();
      if (dialog === "records" && panel.open) openPanel("records");
      if (dialog === "bots" && panel.open) {
        if (active() || state.me < 0 || state.me !== state.host) panel.close();
        else openPanel("bots");
      }
      drag = null;
      orbit = null;
      options = [];
      hintIndex = 0;
      selected = selected.filter((c) => state.game?.hand.includes(c));
      const finishedMove =
        old?.game?.turn === state.me && old?.game?.turn !== state.game?.turn;
      if (finishedMove || (old?.game && !active())) note("");
      const returned = old?.game?.allowed.length && !state.game?.allowed.length;
      if (finishedMove || returned || !active()) selected = [];
      draw(old);
      updateChat();
    };
    socket.onclose = (e) => {
      clearTimeout(deadline);
      if (socket !== ws) return;
      connected = false;
      if (e.code >= 4000 || (!state && retry >= 2)) {
        busy(false);
        panel.close();
        room.hidden = true;
        home.hidden = false;
        state = null;
        room.replaceChildren();
        table?.update(null);
        retry = 0;
        selected = [];
        turnId = "";
        history.replaceState(null, "", "/");
        note(e.reason || "连接失败，请重试");
        return;
      }
      if (state) {
        $("network").innerHTML = network();
        refreshSelection();
      }
      timer = setTimeout(connect, Math.min(8000, 400 * 2 ** retry++));
    };
  }
  connect();
}
let hiddenAt = 0;
document.addEventListener("visibilitychange", () => {
  if (document.hidden) hiddenAt = Date.now();
  else if (
    hiddenAt &&
    Date.now() - hiddenAt > 15000 &&
    state &&
    ws?.readyState === 1
  )
    ws.close();
});
const active = () => state?.game && state.game.turn >= 0;
const pending = () =>
  active() && state.game.tribute.some((t) => t.back == null);
const mine = () => active() && !pending() && state.me === state.game.turn;
const who = (i) => esc(state.players[i]?.name || "空位");
const team = (j) => (j % 2 ? "红队" : "蓝队");
const difficulties = { easy: "简单", normal: "普通", hard: "困难" };
const network = () => icon("network") + (connected ? "在线" : "重连中");
function seat(j) {
  const { players, me, game: g, host } = state,
    p = players[j],
    isMe = j === me;
  const pos = ["south", "east", "north", "west"][(j - Math.max(me, 0) + 4) % 4],
    turn =
      active() &&
      (pending()
        ? g.tribute.some((t) => t.to === j && t.back == null)
        : j === g.turn);
  let status = !p
    ? ""
    : !p.online
      ? "离线"
      : !active()
        ? p.ready
          ? "已准备"
          : "未准备"
        : g.order.includes(j)
          ? ["头游", "二游", "三游"][g.order.indexOf(j)]
          : turn
            ? pending()
              ? "还贡中"
              : "出牌中"
            : g.passes.includes(j)
              ? "不出"
              : "等待";
  const rest =
    p && active() && !g.order.includes(j)
      ? isMe
        ? g.hand.length
        : g.remaining[j]
      : null;
  const label =
    me < 0 ? team(j) : isMe ? "我" : (me + 2) % 4 === j ? "队友" : "对手";
  return (
    '<div class="player ' +
    pos +
    (turn ? " turn" : "") +
    (!p ? " vacant" : "") +
    '">' +
    (p
      ? '<div class="portrait">' +
        (encore ? faceArt(j + "-q") : "") +
        (p.bot
          ? '<span class="botTag" aria-label="机器人" title="机器人">AI · ' +
            difficulties[state.difficulty ?? "normal"] +
            "</span>"
          : "") +
        (turn
          ? '<svg class="ring" viewBox="0 0 100 100"><circle pathLength="100" cx="50" cy="50" r="47"/></svg><time></time>'
          : "") +
        "</div>"
      : '<div class="portrait">' + icon(j) + "</div>") +
    '<div class="info"><div><b>' +
    who(j) +
    '</b><small class="team' +
    (j % 2) +
    '">' +
    label +
    "</small></div>" +
    (p
      ? "<span>" +
        (!active() && host === j ? "房主 · " : "") +
        status +
        (rest != null
          ? " · " + rest + " 张"
          : active() && !g.order.includes(j)
            ? " · 10+ 张"
            : "") +
        "</span>"
      : btn("sit:" + j, "入座", "plus")) +
    "</div>" +
    (p && active() && !g.order.includes(j) && !isMe
      ? '<div class="backs" aria-hidden="true">' +
        "<i></i>".repeat(Math.min(3, rest ?? 3)) +
        "</div>"
      : "") +
    "</div>"
  );
}
function draw(old) {
  const r = state,
    g = r.game,
    i = r.me,
    a = active(),
    awaiting = pending(),
    l = g?.level ?? r.level;
  const last = r.history.at(-1),
    side = Math.max(0, i) % 2;
  const turnKey = a
    ? [
        key,
        r.history.length,
        g.turn,
        g.tribute.map((t) => t.back).join(),
        g.last?.cards.join(","),
        g.passes.join(","),
        awaiting,
      ].join("/")
    : "";
  if (turnId !== turnKey) {
    startTime = Date.now();
    turnId = turnKey;
  }
  const score =
    r.mode === "single"
      ? "单局"
      : [side, 1 - side]
          .map(
            (j, n) =>
              '<span class="team' +
              j +
              '">' +
              (i < 0 ? team(j) : n ? "对方" : "我方") +
              " <b>" +
              ranks[r.score.levels[j]] +
              "</b></span>",
          )
          .join("");
  let html =
    "<nav>" +
    (!a || i < 0 ? tool("leave", "退出房间", "back") : "") +
    '<button data-action="invite" title="复制邀请链接">房间 ' +
    key +
    icon("copy") +
    '</button><div class="score">' +
    score +
    '</div><span class="spacer"></span><span class="level">本局 ' +
    icon(1) +
    ranks[l] +
    '</span><span id="network">' +
    network() +
    "</span>" +
    tool("chat", "聊天", "chat") +
    tool("records", "战绩与观战", "stats") +
    tool("settings", "设置", "settings") +
    "</nav>";
  html +=
    '<section class="arena ' +
    (a && i >= 0 ? "live" : "waiting") +
    '"><div class="felt"><div class="inlay"><div class="mark">放课后掼蛋</div></div></div>' +
    r.players.map((_, j) => seat(j)).join("");
  if (!a) {
    html +=
      '<div class="center wait"><h2>' +
      (g
        ? r.score.champ != null
          ? team(r.score.champ) + "过 A 成功"
          : team(last.order[0]) + "获胜"
        : "等待开场") +
      "</h2>";
    if (g)
      html +=
        "<p>" + last.order.map((j) => esc(last.names[j])).join(" → ") + "</p>";
    else if (r.host === i)
      html +=
        '<div class="setup"><select aria-label="模式" id="mode"><option value="match">完整升级</option><option value="single" ' +
        (r.mode === "single" ? "selected" : "") +
        ">单局</option></select>" +
        (r.mode === "single"
          ? '<select aria-label="级牌" id="level">' +
            ranks
              .slice(0, 13)
              .map(
                (x, j) =>
                  '<option value="' +
                  j +
                  '" ' +
                  (j === l ? "selected" : "") +
                  ">打 " +
                  x +
                  "</option>",
              )
              .join("") +
            "</select>"
          : "") +
        "</div>";
    html +=
      "<p>" +
      r.players.filter((q) => q?.online && q.ready).length +
      " / 4 已准备 · " +
      r.viewers.length +
      ' 人观战</p><div class="buttons">' +
      btn("invite", "邀请", "copy") +
      (i >= 0 && r.host === i && r.players.some((p) => !p || p.bot)
        ? btn("bots", "机器人", "bot")
        : "") +
      (i >= 0
        ? btn(
            "ready",
            r.players[i].ready ? "取消准备" : g ? "准备下一副" : "准备",
            "check",
            "primary",
          )
        : "") +
      "</div></div>";
  } else {
    if (awaiting)
      html +=
        '<div class="center"><b>进贡与还贡</b>' +
        g.tribute
          .map(
            (t) =>
              "<p>" +
              who(t.from) +
              " → " +
              who(t.to) +
              " · " +
              (rank(t.give) === 14
                ? "红 JOKER"
                : rank(t.give) === 13
                  ? "黑 JOKER"
                  : ranks[rank(t.give)]) +
              (t.back == null ? " 等待还贡" : " 已还") +
              "</p>",
          )
          .join("") +
        "</div>";
    else
      html +=
        '<div class="center playzone">' +
        (g.last
          ? '<div class="played">' +
            g.last.cards
              .map((c, k) => Card(c, l, { index: k, encore }))
              .join("") +
            '</div><div class="lastlabel">' +
            who(g.last.seat) +
            " · " +
            g.last.shape.label +
            "</div>"
          : "<h2>" +
            (mine() ? "请你领出" : who(g.turn) + " 领出") +
            "</h2><p>" +
            esc(g.note) +
            "</p>") +
        "</div>";
    if (i >= 0) {
      html +=
        '<div class="actions">' +
        (awaiting
          ? g.allowed.length
            ? btn("return", "还贡", "", "primary ticket", true)
            : "等待其他人还贡"
          : mine()
            ? btn("pass", "不出", "", "quiet", !g.last) +
              btn("hint", "提示", "hint") +
              btn("play", "出牌", "", "primary ticket", true)
            : "<span>等待 " + who(g.turn) + " 出牌</span>") +
        "</div>";
    }
  }
  html += "</section>";
  if (a && i >= 0)
    html +=
      '<div class="hand" aria-label="我的手牌"></div><div class="handtools">' +
      btn("smart", pref.smart ? "还原" : "理牌") +
      tool("clear", "清空选择", "undo") +
      tool("rows", "切换单双排", "cards") +
      "</div>";
  const flight =
    !table?.enabled && pref.motion && room.querySelector(".playzone .played");
  const origin = flight && flight.getBoundingClientRect();
  room.innerHTML = html;
  if (a && i >= 0) layout();
  refreshSelection();
  tick();
  if (!table?.enabled) effects(old, flight, origin);
}
let sortedKey = "",
  packs = [];
function layout() {
  const hand = room.querySelector(".hand");
  if (!hand) {
    table?.update(state);
    return;
  }
  const sortButton = room.querySelector('[data-action="smart"]');
  sortButton.textContent = pref.smart ? "还原" : "理牌";
  sortButton.title = pref.smart ? "恢复原顺序" : "智能理牌";
  sortButton.setAttribute("aria-pressed", String(pref.smart));
  sortButton.disabled = !state.game.hand.length;
  if (!state.game.hand.length) {
    hand.replaceChildren();
    table?.update(state);
    return;
  }
  const { level, hand: original, allowed } = state.game;
  const id = level + ":" + original.join(",");
  if (pref.smart && sortedKey !== id) {
    packs = arrange(original, level);
    sortedKey = id;
  }
  const cards = pref.smart ? packs.flatMap((p) => p.cards) : original,
    n = cards.length;
  const width = hand.clientWidth,
    h = hand.clientHeight;
  const rows =
    (pref.rows === "2" ||
      (pref.rows === "auto" &&
        (width / n < 27 || (table?.enabled && n > 16))) ||
      width / n < 19) &&
    n > 1
      ? 2
      : 1;
  const per = Math.ceil(n / rows);
  const cw = Math.min(
      146,
      h / (rows === 2 ? 2.68 : 1.59),
      width / Math.min(4, per),
    ),
    ch = cw * 1.4;
  const gap = Math.min(cw + 5, (width - cw) / Math.max(1, per - 1));
  hand.style.setProperty("--cw", cw + "px");
  hand.style.setProperty("--gap", gap + "px");
  hand.style.setProperty("--corner", Math.min(gap, cw * 0.41) + "px");
  hand.style.setProperty("--ch", ch + "px");
  hand.dataset.rows = rows;
  hand.classList.toggle("stacked", gap < cw * 0.9);
  hand.innerHTML = Array.from({ length: rows }, (_, row) => {
    const list = cards.slice(row * per, (row + 1) * per);
    return (
      '<div class="row" style="width:' +
      (cw + (list.length - 1) * gap) +
      'px">' +
      list
        .map((c, j) =>
          Card(c, level, {
            encore,
            hand: true,
            selected: selected.includes(c),
            allowed: allowed.includes(c),
            index: j,
            spread: (2 * j - list.length + 1) / Math.max(7, list.length - 1),
            depth: rows === 2 ? 0.045 : 0.12,
          }),
        )
        .join("") +
      "</div>"
    );
  }).join("");
  if (pref.smart) {
    const buttons = hand.querySelectorAll(".card");
    let offset = 0;
    packs.forEach(({ cards, label }, i) => {
      const first = offset;
      for (let j = 0; j < cards.length; j++) {
        const el = buttons[offset++];
        if (label === "散牌") continue;
        el.dataset.pack = i;
        el.title = label + " · 双击选整组";
        el.style.setProperty(
          "--band",
          ["#0b817b", "#985087", "#b57220", "#365997"][i % 4],
        );
        if (offset === first + 1) el.classList.add("packFirst");
      }
    });
  }
  table?.update(state);
}
let lastTap;
window.addEventListener("resize", () => {
  drag = null;
  layout();
});
function refreshSelection() {
  for (const el of room.querySelectorAll("[data-card]")) {
    const yes = selected.includes(+el.dataset.card);
    el.classList.toggle("up", yes);
    el.setAttribute("aria-pressed", yes);
  }
  table?.update(state);
  const g = state?.game;
  const disable = (a, b) => {
    const el = room.querySelector('[data-action="' + a + '"]');
    if (el) el.disabled = b || !connected;
  };
  disable("play", !mine() || !shapes(selected, g.level, g.last?.shape).length);
  disable("pass", !g?.last);
  disable("hint", !mine());
  disable("clear", !selected.length);
  disable("return", selected.length !== 1 || !g?.allowed.includes(selected[0]));
}
function pick(ids, initial) {
  selected = initial
    .filter((c) => !ids.includes(c))
    .concat(ids.filter((c) => !initial.includes(c)));
  refreshSelection();
}

let orbit;
const cameraOptions = [
  ["pitch", "俯角", 22, 64, "°", 32],
  ["yaw", "左右", -32, 32, "°", 0],
  ["distance", "距离", 148, 235, " cm", 180],
  ["lens", "视野", 38, 64, "°", 42],
];
function adjust(name, value) {
  const [, , lo, hi] = cameraOptions.find((o) => o[0] === name);
  pref[name] = Math.max(lo, Math.min(hi, Math.round(value)));
}
room.onwheel = (e) => {
  if (!table?.enabled || panel.open) return;
  e.preventDefault();
  adjust("distance", pref.distance + Math.sign(e.deltaY) * 5);
  localStorage[prefKey] = JSON.stringify(pref);
  table.update(state);
};
room.onpointerleave = () => table?.highlight(null);
room.addEventListener("focusin", (e) =>
  table?.highlight(e.target.closest("[data-card]")),
);
room.addEventListener("focusout", () => table?.highlight(null));
room.onpointerdown = (e) => {
  if (e.target.closest("button:not([data-card]),select,nav")) return;
  const card = table?.enabled ? table.hit(e) : e.target.closest("[data-card]");
  if (!card && table?.enabled && e.button === 0 && e.isPrimary) {
    orbit = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      pitch: pref.pitch,
      yaw: pref.yaw,
    };
    room.setPointerCapture(e.pointerId);
    return;
  }
  if (!card || e.button !== 0 || !e.isPrimary) return;
  e.preventDefault();
  room.setPointerCapture(e.pointerId);
  const row = card.parentElement,
    items = [...row.children].map((b) => +b.dataset.card);
  drag = {
    id: e.pointerId,
    card,
    moved: false,
    initial: selected.slice(),
    start: items.indexOf(+card.dataset.card),
    items,
    startX: e.clientX,
    gap: parseFloat(getComputedStyle(row).getPropertyValue("--gap")),
  };
  pick([+card.dataset.card], drag.initial);
};
room.onpointermove = (e) => {
  if (orbit?.id === e.pointerId) {
    adjust("pitch", orbit.pitch + ((e.clientY - orbit.y) * 70) / innerHeight);
    adjust("yaw", orbit.yaw + ((e.clientX - orbit.x) * 75) / innerWidth);
    table.update(state);
    return;
  }
  if (!drag && e.pointerType === "mouse") table?.highlight(table.hit(e));

  if (!drag || drag.id !== e.pointerId) return;
  const { initial, start, items, startX, gap } = drag;
  if (Math.abs(e.clientX - startX) > gap * 0.5) drag.moved = true;
  const end = Math.min(
    items.length - 1,
    Math.max(0, start + Math.round((e.clientX - startX) / gap)),
  );
  if (end === drag.end) return;
  drag.end = end;
  pick(items.slice(Math.min(start, end), Math.max(start, end) + 1), initial);
};
// The room captures pointers for sliding, so native dblclick targets the
// room rather than the card. Recognize a pair of unmoved taps here.
room.onpointerup = (e) => {
  if (orbit?.id === e.pointerId) {
    orbit = null;
    localStorage[prefKey] = JSON.stringify(pref);
  }
  if (drag?.id !== e.pointerId) return;
  const { card, moved } = drag;
  drag = null;
  if (moved || !card.hasAttribute("data-pack") || pending()) {
    lastTap = undefined;
    return;
  }
  if (lastTap?.card === card && e.timeStamp - lastTap.time < 360) {
    selected = packs[+card.dataset.pack].cards.slice();
    lastTap = undefined;
    refreshSelection();
  } else lastTap = { card, time: e.timeStamp };
};
room.onlostpointercapture = (e) => {
  if (orbit?.id === e.pointerId) orbit = null;
  if (drag?.id === e.pointerId) drag = null;
};
room.onpointercancel = () => {
  orbit = null;
  if (drag) selected = drag.initial;
  drag = null;
  refreshSelection();
};
function tick() {
  if (!state) return;
  const secs = pref.seconds;
  const left = Math.max(0, secs - (Date.now() - startTime) / 1000);
  for (const t of room.querySelectorAll("time")) {
    t.hidden = !secs;
    t.textContent = Math.ceil(left) + "s";
    t.previousElementSibling.style.setProperty(
      "--pct",
      secs ? (100 * left) / secs : 100,
    );
  }
}
setInterval(tick, 250);
function updateChat() {
  if (dialog !== "chat") return;
  $("log").innerHTML =
    state.chat.map((s) => "<p>" + esc(s) + "</p>").join("") || "还没有消息";
  $("log").scrollTop = $("log").scrollHeight;
}
function openPanel(type) {
  dialog = type;
  const r = state;
  let title = "",
    h = "";
  if (type === "join") {
    title = "加入房间";
    h =
      '<label>昵称<input id="joinName" maxlength="14" value="' +
      esc(nick.value) +
      '" autocomplete="nickname"></label><label>六位房间号<input id="code" inputmode="numeric" maxlength="6" value="' +
      (/^\d{6}$/.test(urlCode) ? urlCode : "") +
      '"></label><div class="buttons"><button id="watch" data-action="watch">' +
      icon("eye") +
      '观战</button><button class="primary" id="enter" data-action="enter">加入房间</button></div>';
  } else if (type === "bots") {
    title = "机器人";
    const difficulty = r.difficulty ?? "normal";
    h =
      '<div class="difficulty" role="group" aria-label="全桌机器人难度">' +
      Object.entries(difficulties)
        .map(
          ([key, name]) =>
            '<button data-action="difficulty:' +
            key +
            '" aria-pressed="' +
            (key === difficulty) +
            '">' +
            name +
            "</button>",
        )
        .join("") +
      '</div><p class="strategy">' +
      {
        easy: "从小牌开始，适合熟悉规则",
        normal: "保留组合，配合队友出牌",
        hard: "预判收尾，给队友送牌并拦截对手",
      }[difficulty] +
      "</p>" +
      r.players
        .map((p, j) => {
          const pos = ["自己", "下家", "对家", "上家"][(j - r.me + 4) % 4];
          return (
            '<div class="botSeat"><span>' +
            pos +
            "</span><b>" +
            who(j) +
            "</b>" +
            (!p
              ? btn("addBot:" + j, "添加", "plus")
              : p.bot
                ? btn("removeBot:" + j, "移除", "close")
                : "真人") +
            "</div>"
          );
        })
        .join("") +
      "<p class='botHelp'>难度对全桌机器人生效。调整后请重新准备。</p>" +
      (r.players.includes(null)
        ? btn("fillBots", "补齐全部空位", "bot", "primary")
        : "");
  } else if (type === "settings") {
    title = "偏好设置";
    const select = (id, label, values) =>
      "<label>" +
      label +
      '<select data-pref="' +
      id +
      '">' +
      values
        .map(
          ([k, v]) =>
            '<option value="' +
            k +
            '" ' +
            (String(pref[id]) === String(k) ? "selected" : "") +
            ">" +
            v +
            "</option>",
        )
        .join("") +
      "</select></label>";
    h =
      select(
        "theme",
        encore ? "乐队主题" : "绒布颜色",
        suitsOrder.map((s) => [s, palette[s]]),
      ) +
      select("rows", "手牌排列", [
        ["auto", "自动"],
        [1, "单排"],
        [2, "双排"],
      ]) +
      select("seconds", "思考提醒", [
        [0, "关闭"],
        [15, "15 秒"],
        [30, "30 秒"],
        [60, "60 秒"],
      ]) +
      select("motion", "动画", [
        [true, "开启"],
        [false, "关闭"],
      ]) +
      (encore
        ? ""
        : cameraOptions
            .map(
              ([id, label, min, max, unit]) =>
                '<label class="lens">' +
                label +
                '<input type="range" min="' +
                min +
                '" max="' +
                max +
                '" data-pref="' +
                id +
                '" value="' +
                pref[id] +
                '"><span>' +
                pref[id] +
                unit +
                "</span></label>",
            )
            .join("") +
          btn("resetCamera", "重置视角") +
          "<p>拖动桌布调整方向和俯角，滚轮调整距离。</p>") +
      "<p>提醒仅在本机显示，超时不会自动出牌。窄屏下优先保证牌面可读。</p>" +
      btn("credits", "素材说明", "music");
  } else if (type === "credits") {
    title = "素材说明";
    h = encore
      ? '<a href="/art/credits.html" target="_blank" rel="noopener">照片来源与许可</a>'
      : "<p>放课后掼蛋 · Three.js / MIT<br>三维牌桌与纸牌采用程序化建模和本地纹理。</p>";
  } else if (type === "options") {
    title = "选择配牌方式";
    h = options.map((o, j) => btn("option:" + j, o.label)).join("");
  } else if (type === "chat") {
    title = "房间聊天";
    h =
      '<div id="log"></div><input id="msg" placeholder="输入消息" maxlength="80"><div class="buttons">' +
      btn("emoji", "赞", "check") +
      btn("send", "发送", "", "primary") +
      "</div>";
  } else if (type === "records") {
    title = "房间记录";
    h =
      "<p>观战 · " +
      (r.viewers.map(esc).join("、") || "暂无") +
      "</p>" +
      r.score.fails
        .map((x, i) => team(i) + "过 A 失败 " + x + " 次")
        .join(" / ") +
      (r.history
        .slice()
        .reverse()
        .map(
          (x) =>
            "<p>打 " +
            ranks[x.level] +
            " · " +
            x.order.map((j) => esc(x.names[j])).join(" → ") +
            "</p>",
        )
        .join("") || "<p>暂无已结算牌局</p>");
  }
  panel.innerHTML =
    "<header><h2>" +
    title +
    "</h2>" +
    tool("close", "关闭", "close") +
    "</header>" +
    h +
    '<output role="status"></output>';
  if (!panel.open) panel.showModal();
  if (type === "chat") updateChat();
  const input =
    type === "join" && !$("code").value
      ? $("code")
      : panel.querySelector("input");
  input?.focus();
  input?.select();
}
panel.onclose = () => (dialog = "");
panel.onkeydown = (e) => {
  if (e.key === "Enter" && !e.isComposing && e.target.matches("input"))
    $(dialog === "chat" ? "msg" : "code")
      .parentElement.closest("dialog")
      .querySelector(dialog === "chat" ? '[data-action="send"]' : "#enter")
      .click();
};
document.oninput = (e) => {
  if (e.target.type !== "range") return;
  const f = e.target.dataset.pref;
  adjust(f, e.target.value);
  e.target.nextElementSibling.textContent =
    pref[f] + cameraOptions.find((o) => o[0] === f)[4];
  table?.update(state);
};
document.onchange = (e) => {
  const el = e.target,
    f = el.dataset.pref;
  if (f) {
    pref[f] =
      f === "motion"
        ? el.value === "true"
        : f === "rows"
          ? el.value
          : Number(el.value);
    theme();
    if (state) {
      layout();
      tick();
    }
  }
  if (["mode", "level"].includes(el.id))
    send("config", { mode: $("mode").value, level: +($("level")?.value || 0) });
};
document.onclick = async (e) => {
  const el = e.target.closest("button");
  if (!el) return;
  if (el.dataset.card && e.detail === 0) {
    pick([+el.dataset.card], selected);
    return;
  }
  const [t, x] = (el.dataset.action || "").split(":"),
    j = Number(x);
  if (t === "resetCamera") {
    for (const [id, , , , , v] of cameraOptions) pref[id] = v;
    theme();
    table?.update(state);
    openPanel("settings");
  } else if (t === "theme") {
    pref.theme = j;
    theme();
  } else if (t === "create") {
    if (!nick.value.trim()) {
      nick.focus();
      return note("请输入昵称");
    }
    busy(true);
    try {
      const res = await fetch("/api/create", {
        method: "POST",
        signal: AbortSignal.timeout(15000),
      });
      const k = await res.text();
      if (!res.ok || !/^\d{6}$/.test(k)) throw Error();
      enter(k);
    } catch {
      busy(false);
      note("建房失败，请重试");
    }
  } else if (
    ["settings", "join", "chat", "records", "credits", "bots"].includes(t)
  )
    openPanel(t);
  else if (t === "close") panel.close();
  else if (t === "enter" || t === "watch") {
    if (!/^\d{6}$/.test($("code").value)) {
      panel.querySelector("output").textContent = "请输入六位房间号";
      return;
    }
    nick.value = $("joinName").value.trim();
    if (!nick.value) {
      panel.querySelector("output").textContent = "请输入昵称";
      $("joinName").focus();
      return;
    }
    enter($("code").value, t === "watch");
  } else if (t === "invite") {
    try {
      await navigator.clipboard.writeText(location.href);
      note("邀请链接已复制");
    } catch {
      prompt("复制邀请链接", location.href);
    }
  } else if (t === "difficulty") {
    if (x !== (state.difficulty ?? "normal"))
      send("bots", { op: "difficulty", difficulty: x });
  } else if (t === "addBot" || t === "removeBot" || t === "fillBots") {
    if (t === "fillBots") panel.close();
    send("bots", {
      op: t === "fillBots" ? "fill" : t === "addBot" ? "add" : "remove",
      index: j,
    });
  } else if (t === "smart") {
    pref.smart = !pref.smart;
    localStorage[prefKey] = JSON.stringify(pref);
    layout();
    if (pref.smart && !pending()) note("双击选整组", true);
    else if ($("notice").classList.contains("sortTip")) note("");
  } else if (t === "rows") {
    pref.rows = room.querySelector(".hand").dataset.rows === "2" ? "1" : "2";
    theme();
    layout();
  } else if (t === "hint") {
    const list = hints(state.game);
    if (!list.length) return note("没有更大的牌");
    selected = list[hintIndex++ % list.length];
    refreshSelection();
  } else if (t === "clear") {
    selected = [];
    refreshSelection();
  } else if (t === "play" || t === "option") {
    if (panel.open) panel.close();
    send("play", { cards: selected, label: options[j]?.label });
  } else if (t === "send" || t === "emoji") {
    const text = t === "emoji" ? "👍" : $("msg").value.trim();
    if (text) send("chat", { text });
    if (t === "send") $("msg").value = "";
  } else if (t === "sit") send(t, { index: j });
  else if (t === "return") send(t, { card: selected[0] });
  else if (["pass", "ready", "leave"].includes(t)) send(t);
};
function effects(old, flight, origin) {
  if (!pref.motion) return;
  const prev = old?.game,
    g = state.game;
  if (!g) return;
  const played = room.querySelector(".played");
  const changed = prev?.last?.cards.join() !== g.last?.cards.join();
  function reveal(delay) {
    room.querySelector(".center")?.animate([{ opacity: 0 }, { opacity: 1 }], {
      delay,
      duration: 130,
      fill: "backwards",
    });
  }
  if (active() && (!prev || prev.turn < 0)) {
    const hand = room.querySelector(".hand");
    if (!hand) return;
    reveal(420);
    const top = hand.getBoundingClientRect().top;
    // Opacity on the 3D container would flatten the two printed sides.
    hand.querySelectorAll(".stock").forEach((el, i) => {
      const box = el.parentElement.getBoundingClientRect();
      const x = innerWidth / 2 - box.left - box.width / 2;
      const y = top * 0.48 - box.top - box.height / 2;
      const delay = i * 13;
      el.parentElement.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 40,
        delay,
        fill: "backwards",
      });
      el.animate(
        [
          {
            transform: `translate(${x}px,${y}px) rotate(-14deg) rotateY(180deg)`,
          },
          {
            transform: `translate(${x * 0.44}px,${y * 0.61}px) rotate(-5deg) rotateY(125deg)`,
            offset: 0.43,
          },
          {
            transform: "translate(0,0) rotate(0deg) rotateY(0deg)",
          },
        ],
        {
          duration: 390,
          delay,
          easing: "cubic-bezier(.3,.06,.22,1)",
          fill: "backwards",
        },
      );
    });
  }
  if (flight && prev?.turn >= 0 && (changed || !active())) {
    if (!played) reveal(220);
    flight.classList.add("collect");
    Object.assign(flight.style, {
      left: origin.x + "px",
      top: origin.y + "px",
      width: origin.width + "px",
    });
    room.append(flight);
    flight.animate(
      [
        { transform: "translate(0,0)", opacity: 1 },
        {
          transform: "translate(-4vw,-2vh) rotate(-4deg)",
          opacity: 0.85,
          offset: 0.48,
        },
        { transform: "translate(-14vw,-10vh) rotate(-12deg)", opacity: 0 },
      ],
      { duration: 270, easing: "ease-in" },
    ).onfinish = () => flight.remove();
  }
  if (played && prev && changed) {
    room.querySelector(".lastlabel").animate([{ opacity: 0 }, { opacity: 1 }], {
      delay: 190,
      duration: 135,
      fill: "backwards",
    });
    const delta = (g.last.seat - Math.max(0, state.me) + 4) % 4;
    const from = ["0,24vh", "30vw,0", "0,-14vh", "-30vw,0"][delta];
    [...played.children].forEach((card, i) =>
      card.animate(
        [
          {
            transform: `translate(${from}) rotate(${delta === 1 ? 9 : -9}deg)`,
            opacity: 0,
          },
          { opacity: 1, offset: 0.27 },
          { transform: "translate(0,-.55vh) rotate(-1deg)", offset: 0.84 },
          { transform: "translate(0,0) rotate(0deg)" },
        ],
        {
          duration: 310,
          delay: i * 14,
          easing: "cubic-bezier(.22,.45,.32,1)",
          fill: "backwards",
        },
      ),
    );
  }
}
if (/^\d{6}$/.test(urlCode)) {
  if (localStorage["dt:" + urlCode] && nick.value) enter(urlCode);
  else openPanel("join");
}
