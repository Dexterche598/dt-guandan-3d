import { rank, suit, wild, ranks } from "./rules.js";
export const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const paths = {
  bot: "M12 7V3m-2 0h4M4 7h16v13H4ZM1 12v4m22-4v4M9 12v1m6-1v1m-6 4h6",
  plus: "M12 4v16M4 12h16",
  right: "m9 5 7 7-7 7",
  back: "M20 12H4m7-7-7 7 7 7",
  door: "M12 4h8v16h-8M3 12h12m-5-5 5 5-5 5",
  pulse: "M2 12h3l2-7 3 15 4-17 3 14 2-5h3",
  edit: "M14 6l4 4M4 20l5-1L21 7l-4-4L5 15Z",
  settings:
    "M9 3h6l.6 2.6 2 .9 2.5-.6 2.2 4.6-2 1.8.1 1.5 1.4 2-2.8 4-2.6-.7-1.6.7-.7 2H9.9l-.7-2-1.8-.8-2.5.8-2.8-4 1.4-2 .1-1.5-2-1.8 2.3-4.6 2.5.6 2-.9Z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0",
  close: "M5 5l14 14M19 5 5 19",
  chat: "M3 4h18v13H9l-6 4ZM7 9h10M7 13h6",
  copy: "M8 8h12v13H8ZM4 16V3h12",
  network: "M4 19v-3M9 19v-7M14 19V8M19 19V4",
  hint: "M9 17h6c0-4 4-4 4-9a7 7 0 0 0-14 0c0 5 4 5 4 9M10 21h4",
  eye: "M2 12Q12-3 22 12 12 27 2 12M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  stats: "M5 20V9h4v11m1-14V4h4v16m1-9h4v9M3 20h18",
  undo: "M4 10h11a5 5 0 1 1 0 10H9m0-15-5 5 5 5",
  cards: "M8 4h12v17H8zM5 18 2 5l3-1",
  check: "m4 12 5 5L20 6",
  pick: "M2 7C2 1 22 1 22 7S15 22 12 22 2 13 2 7Z",
  music:
    "M9 17V5l12-3v14M9 9l12-3M9 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0M21 15a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
};
export const suits = [
  "M12 1C10 5 1 9 1 15c0 5 7 6 10 2l-2 6h6l-2-6c3 4 10 3 10-2C23 9 14 5 12 1",
  "M12 22C9 18 1 13 1 7 1 1 9 0 12 5 15 0 23 1 23 7 23 13 15 18 12 22",
  "M9 10a5.3 5.3 0 1 1 6 0 5.5 5.5 0 1 1-2 7l2 6H9l2-6a5.5 5.5 0 1 1-2-7",
  "M12 0 21 12 12 24 3 12Z",
];
export function icon(k) {
  const filled = typeof k === "number";
  return (
    '<svg aria-hidden="true" viewBox="0 0 24 24" ' +
    (filled
      ? 'fill="currentColor"'
      : 'stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"') +
    '><path d="' +
    (filled ? suits[k] : paths[k]) +
    '"/></svg>'
  );
}
export const button = (a, title, k = "", cls = "", off = false) =>
  '<button type="button" data-action="' +
  a +
  '" class="' +
  cls +
  '" ' +
  (off ? "disabled" : "") +
  ">" +
  (k ? icon(k) : "") +
  title +
  "</button>";
export const tool = (a, title, k) =>
  '<button data-action="' +
  a +
  '" title="' +
  title +
  '" aria-label="' +
  title +
  '">' +
  icon(k) +
  "</button>";
export const cloth = ["墨绿", "酒红", "藏蓝", "烟紫"];
export const bands = ["MyGO!!!!!", "结束乐队", "有刺无刺", "Ave Mujica"];
export function faceArt(id) {
  return (
    '<img draggable="false" alt="" class="art" src="/art/' + id + '.webp">'
  );
}
export const suitsOrder = [1, 0, 3, 2];
// Standard pip positions, read from the top edge of the printed card.
function spots(r, s) {
  if (r === 12) return '<span class="ace">' + icon(s) + "</span>";
  const count = r + 2;
  const rows =
    count < 4
      ? []
      : count < 6
        ? [14, 86]
        : count < 9
          ? [14, 50, 86]
          : [14, 38, 62, 86];
  const middle = {
    2: [14, 86],
    3: [14, 50, 86],
    5: [50],
    7: [32],
    8: [32, 68],
    9: [50],
    10: [26, 74],
  };
  const dot = (x, y) =>
    '<i style="left:' + x + "%;top:" + y + '%">' + icon(s) + "</i>";
  return (
    '<span class="pips">' +
    rows.map((y) => dot(20, y) + dot(80, y)).join("") +
    (middle[count] || []).map((y) => dot(50, y)).join("") +
    "</span>"
  );
}
export function Card(
  c,
  l,
  {
    encore = false,
    hand = false,
    selected = false,
    allowed = false,
    index = 0,
    spread = 0,
    depth = 0,
  } = {},
) {
  const r = rank(c),
    s = suit(c),
    joker = r > 12,
    color = joker ? r - 13 : s,
    tag = hand ? "button" : "div",
    isWild = wild(c, l);

  const art = joker ? "joker" + (r - 13) : s + "-" + ranks[r].toLowerCase();
  const label = joker
    ? ranks[r]
    : "黑桃 红桃 梅花 方块".split(" ")[s] + ranks[r] + (isWild ? "逢人配" : "");
  const corner =
    (joker ? "JOKER".split("").join("<br>") : ranks[r] + icon(s)) +
    (isWild ? "<small>配</small>" : r === l ? "<small>级</small>" : "");
  return (
    "<" +
    tag +
    ' class="card suit' +
    color +
    (allowed ? " allowed" : "") +
    (selected ? " up" : "") +
    (joker ? " joker" : "") +
    '" style="--i:' +
    index +
    ";--tilt:" +
    (spread * depth * 52).toFixed(2) +
    "deg;--arc:" +
    (spread * spread * depth * 100).toFixed(2) +
    "%" +
    '" aria-label="' +
    label +
    '" ' +
    (hand ? 'data-card="' + c + '" aria-pressed="' + selected + '"' : "") +
    '><span class="stock"><span class="front">' +
    (encore && (joker || (r >= 9 && r <= 11))
      ? faceArt(art)
      : joker
        ? ""
        : r >= 9 && r <= 11
          ? spots(12, s)
          : spots(r, s)) +
    '<span class="corner">' +
    corner +
    '</span><span aria-hidden="true" class="corner inverted">' +
    corner +
    '</span></span><span class="back"></span></span></' +
    tag +
    ">"
  );
}
