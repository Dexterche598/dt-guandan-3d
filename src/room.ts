import {
  check,
  choices,
  fresh,
  giveBack,
  play,
  returns,
  settle,
  start,
  type Game,
  type Score,
} from "./game.ts";
import { random } from "./cards.ts";
import { hints } from "../web/hints.js";
import { chooseMove, chooseReturn } from "../web/strategy.js";
export const code = () => String(100000 + random(900000));
export type Player = {
  id: string;
  name: string;
  ready: boolean;
  bot?: boolean;
};
export type Room = {
  v: number;
  seats: (Player | null)[];
  viewers: Player[];
  mode: "single" | "match";
  difficulty?: "easy" | "normal" | "hard";
  level: number;
  score: Score;
  g?: Game;
  history: { order: number[]; level: number; step: number; names: string[] }[];
  chat: string[];
  chatSeq?: number;
};
export const create = (): Room => ({
  v: 0,
  seats: [null, null, null, null],
  viewers: [],
  mode: "match",
  level: 0,
  score: fresh(),
  history: [],
  chat: [],
});
export const seat = (r: Room, id: string) =>
  r.seats.findIndex((p) => p?.id === id);
export const active = (r: Room) => !!r.g && r.g.turn !== -1;
const owner = (r: Room) => r.seats.findIndex((p) => p && !p.bot);
const present = (p: Player, online: Set<string>) => !!p.bot || online.has(p.id);
function resetReady(r: Room) {
  for (const p of r.seats) if (p) p.ready = !!p.bot;
}
const clean = (s: unknown, n: number) =>
  typeof s === "string"
    ? s
        .trim()
        .replace(/[\u0000-\u001f]/g, "")
        .slice(0, n)
    : "";
export function join(r: Room, m: any) {
  check(typeof m.id === "string" && /^[a-f0-9]{32}$/.test(m.id), "身份无效");
  if ([...r.seats, ...r.viewers].some((p) => p?.id === m.id)) return;
  const p = { id: m.id, name: clean(m.name, 14), ready: false };
  check(p.name, "请输入昵称");
  const i = r.seats.indexOf(null);
  if (i < 0 || m.watch) {
    check(r.viewers.length < 6, "观战已满");
    r.viewers.push(p);
  } else r.seats[i] = p;
  r.v++;
}
export function project(r: Room, id: string, online: Set<string>) {
  const i = seat(r, id),
    g = r.g;
  return {
    v: r.v,
    me: i,
    host: owner(r),
    mode: r.mode,
    difficulty: r.difficulty ?? "normal",
    level: r.level,
    score: r.score,
    history: r.history,
    chat: r.chat,
    chatSeq: r.chatSeq ?? 0,
    players: r.seats.map(
      (p) =>
        p && {
          name: p.name,
          ready: p.ready,
          online: present(p, online),
          bot: !!p.bot,
        },
    ),
    viewers: r.viewers.filter((p) => online.has(p.id)).map((p) => p.name),
    game: g && {
      turn: g.turn,
      autoPass: forcedPass(g),
      level: g.level,
      hand: g.hands[i] ?? [],
      remaining: g.hands.map((h) => (h.length <= 10 ? h.length : null)),
      order: g.order,
      last: g.last,
      passes: g.passes,
      note: g.note,
      tribute: g.tribute,
      allowed: returns(g, i),
    },
  };
}
// The caller supplies a private draft and commits only after successful validation.
export function act(r: Room, id: string, m: any, online: Set<string>) {
  const i = seat(r, id),
    p = r.seats[i] ?? r.viewers.find((p) => p.id === id);
  check(p, "请重新加入");
  const g = r.g;
  if (m.t === "chat") {
    const msg = clean(m.text, 80);
    check(msg, "消息不能为空");
    r.chatSeq = (r.chatSeq ?? 0) + 1;
    r.chat = [...r.chat, p.name + " · " + msg].slice(-20);
    return;
  }
  check(m.v === r.v, "牌局已更新，请重试");
  if (m.t === "rename") {
    check(i >= 0, "观战中");
    const name = clean(m.name, 14);
    check(name, "请输入昵称");
    p.name = name;
  } else if (m.t === "leave" || m.t === "sit") {
    check(i < 0 || !active(r), "牌局中请保留座位");
    if (m.t === "sit") {
      check(
        Number.isInteger(m.index) && r.seats[m.index] === null,
        "座位不可用",
      );
      r.seats[m.index] = p;
      p.ready = false;
    }
    if (i >= 0) r.seats[i] = null;
    else r.viewers = r.viewers.filter((q) => q.id !== id);
    if (i >= 0 && owner(r) < 0) r.seats.fill(null);
  } else {
    check(i >= 0, "观战中");
    if (m.t === "bots") {
      check(!active(r) && owner(r) === i, "仅房主可在局间调整机器人");
      const add = (j: number) => {
        check(r.seats[j] === null, "座位已占用");
        r.seats[j] = {
          id: "bot:" + j,
          name: ["青禾", "小满", "白露", "冬青"][j],
          ready: true,
          bot: true,
        };
      };
      if (m.op === "difficulty") {
        check(["easy", "normal", "hard"].includes(m.difficulty), "难度无效");
        r.difficulty = m.difficulty;
      } else if (m.op === "fill") {
        check(r.seats.includes(null), "没有空位");
        r.seats.forEach((q, j) => {
          if (!q) add(j);
        });
      } else {
        check(
          Number.isInteger(m.index) && m.index >= 0 && m.index < 4,
          "座位无效",
        );
        if (m.op === "add") add(m.index);
        else {
          check(m.op === "remove" && r.seats[m.index]?.bot, "只能移除机器人");
          r.seats[m.index] = null;
        }
      }
      resetReady(r);
    } else if (m.t === "config") {
      check(!active(r) && owner(r) === i && !r.g, "仅首局房主可设置");
      check(
        ["single", "match"].includes(m.mode) &&
          Number.isInteger(m.level) &&
          m.level >= 0 &&
          m.level <= 12,
        "设置无效",
      );
      r.mode = m.mode;
      r.level = m.mode === "single" ? m.level : 0;
      resetReady(r);
    } else if (m.t === "ready") {
      check(!active(r), "已经开局");
      p.ready = !p.ready;
      if (r.seats.every((q) => q?.ready && present(q, online))) {
        const reset = r.score.champ !== undefined || r.mode === "single";
        if (reset) r.score = fresh();
        const prior = reset ? [] : (g?.order ?? []);
        r.g = start(
          r.mode === "single"
            ? r.level
            : r.score.levels[prior.length ? prior[0] % 2 : 0],
          prior,
        );
        r.seats.forEach((q) => (q!.ready = false));
      }
    } else {
      check(g && active(r), "尚未开局");
      if (m.t === "return") giveBack(g, i, m.card);
      else {
        check(m.t === "play" || m.t === "pass", "操作无效");
        if (m.t === "play") {
          check(m.cards?.length, "请选择牌");
          const opts = choices(g, i, m.cards);
          if (opts.length > 1 && !m.label)
            return { options: opts, v: r.v, cards: m.cards };
        }
        play(g, i, m.t === "pass" ? [] : m.cards, m.label);
        checked.delete(g);
        if (g.turn === -1) {
          const caller = r.history.at(-1)?.order[0] ?? 0;
          const step =
            r.mode === "single" ? 0 : settle(r.score, g.order, caller % 2);
          r.history.push({
            order: g.order,
            level: g.level,
            step,
            names: r.seats.map((q) => q!.name),
          });
          if (r.history.length > 100) r.history.shift();
          resetReady(r);
        }
      }
    }
  }
  r.v++;
}
export function processMessage(
  r: Room,
  id: string | undefined,
  m: any,
  online: Set<string>,
) {
  const draft = structuredClone(r);
  if (!id) {
    check(m.t === "join", "请先入房");
    draft.viewers = draft.viewers.filter(
      (p) => online.has(p.id) || p.id === m.id,
    );
    join(draft, m);
  } else {
    const reply = act(draft, id, m, online);
    if (reply) return { reply };
  }
  return { draft };
}

// A broadcast projects the same immutable snapshot for every connected peer.
const checked = new WeakMap<Game, boolean>();
function forcedPass(g: Game) {
  if (!g.last || g.turn < 0 || g.tribute.some((t) => t.back === undefined))
    return false;
  let result = checked.get(g);
  if (result === undefined) {
    result = !hints({ hand: g.hands[g.turn], level: g.level, last: g.last })
      .length;
    checked.set(g, result);
  }
  return result;
}

export function turnKey(r: Room) {
  const g = r.g!;
  return JSON.stringify([
    g.turn,
    g.last?.cards,
    g.passes,
    g.tribute.map((t) => t.back),
    g.hands.map((h) => h.length),
  ]);
}

export const botDelay = 950;
export function botSeat(r: Room, online: Set<string>) {
  const g = r.g;
  if (!g || g.turn < 0 || !r.seats.some((p) => p && !p.bot && online.has(p.id)))
    return -1;
  const pending = g.tribute.filter((t) => t.back === undefined);
  if (pending.length) return pending.find((t) => r.seats[t.to]?.bot)?.to ?? -1;
  return r.seats[g.turn]?.bot || forcedPass(g) ? g.turn : -1;
}

// Re-evaluate the latest persisted state after the delay. Robots submit
// exactly one action through the same validation and settlement as humans.
export function botStep(r: Room, online: Set<string>) {
  const i = botSeat(r, online);
  if (i < 0) return;
  const id = r.seats[i]!.id;
  if (forcedPass(r.g!))
    return processMessage(r, id, { t: "pass", v: r.v }, online).draft;
  const { hand, allowed, level, last, remaining } = project(
    r,
    id,
    online,
  ).game!;
  const move = allowed.length
    ? undefined
    : chooseMove(hand, level, last, i, remaining, r.difficulty);
  const message = allowed.length
    ? { t: "return", card: chooseReturn(hand, level, allowed, r.difficulty) }
    : move
      ? { t: "play", cards: move.cards, label: move.shape.label }
      : { t: "pass" };
  return processMessage(r, id, { ...message, v: r.v }, online).draft;
}
