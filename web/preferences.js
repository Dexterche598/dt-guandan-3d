import { cloth, suitsOrder } from "./kit.js";

// Each list carries its storage type. HTML controls always submit strings.
/** @type {[boolean,string][]} */
const toggle = [
  [true, "开启"],
  [false, "关闭"],
];
/** @type {Record<"shape"|"theme"|"rows"|"motion"|"sound"|"spatial"|"seconds"|"quality",[string,[string|number|boolean,string][]]>} */
export const choices = {
  theme: ["绒布颜色", suitsOrder.map((s) => [s, cloth[s]])],
  rows: [
    "手牌排列",
    [
      ["auto", "自动"],
      ["1", "单排"],
      ["2", "双排"],
    ],
  ],
  seconds: [
    "思考提醒",
    [
      [0, "关闭"],
      [15, "15 秒"],
      [30, "30 秒"],
      [60, "60 秒"],
    ],
  ],
  motion: ["动画", toggle],
  sound: ["操作音效", toggle],
  spatial: [
    "牌桌视图",
    [
      [true, "三维牌室"],
      [false, "兼容牌桌"],
    ],
  ],
  shape: [
    "牌桌形状",
    [
      ["round", "圆桌"],
      ["square", "方桌"],
    ],
  ],
  quality: [
    "三维画质",
    [
      [0, "低"],
      [1, "中"],
      [2, "高"],
    ],
  ],
};
/** @type {["pitch"|"yaw"|"distance"|"lens", string, number, number, string, number][]} */
export const cameraOptions = [
  ["pitch", "俯角", 22, 64, "°", 38],
  ["yaw", "左右", -32, 32, "°", 0],
  ["distance", "距离", 148, 235, "", 184],
  ["lens", "视野", 38, 64, "°", 45],
];
export function cameraValue(name, value) {
  const [, , lo, hi] = cameraOptions.find((o) => o[0] === name);
  return Math.max(lo, Math.min(hi, Math.round(value * 10) / 10));
}
export function choice(name, value) {
  return choices[name]?.[1].find(([key]) => String(key) === String(value))?.[0];
}
export function preferences(raw, reduced = false) {
  let saved;
  try {
    saved = JSON.parse(raw);
  } catch {
    saved = null;
  }
  const pref = {
    shape: "round",
    theme: 0,
    rows: "auto",
    seconds: 30,
    motion: !reduced,
    sound: false,
    spatial: true,
    quality: 1,
    smart: saved?.smart === true,
    pitch: 38,
    yaw: 0,
    distance: 184,
    lens: 45,
  };
  for (const name of Object.keys(choices))
    pref[name] = choice(name, saved?.[name]) ?? pref[name];
  for (const [name, , , , , initial] of cameraOptions)
    pref[name] = Number.isFinite(saved?.[name])
      ? cameraValue(name, saved[name])
      : initial;
  return pref;
}
