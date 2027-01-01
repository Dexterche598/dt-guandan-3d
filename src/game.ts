import {
  deal,
  power,
  random,
  rank,
  shapes,
  wild,
  type Shape,
} from "./cards.ts";
export function check(ok: unknown, msg: string): asserts ok {
  if (!ok) throw Error(msg);
}
export type Move = { seat: number; cards: number[]; shape: Shape };
export type Tribute = { from: number; to: number; give: number; back?: number };
export type Game = {
  hands: number[][];
  level: number;
  turn: number;
  order: number[];
  last?: Move;
  passes: number[];
  tribute: Tribute[];
  note: string;
};
export type Score = { levels: number[]; fails: number[]; champ?: number };
export const fresh = (): Score => ({ levels: [0, 0], fails: [0, 0] });
export function score(s: Score, order: number[], level: number) {
  const win = order[0] % 2,
    place = order.indexOf((order[0] + 2) % 4);
  check(place >= 1, "缺少名次");
  if (level === 12) {
    // Calling side is handled by settle, including if both sides reached ace.
    if (s.levels[win] === 12 && place < 3) s.champ = win;
  }
  s.levels[win] = Math.min(12, s.levels[win] + 4 - place);
  return 4 - place;
}
export function settle(s: Score, order: number[], caller: number) {
  const playingA = s.levels[caller] === 12,
    win = order[0] % 2;
  const step = score(s, order, win === caller ? s.levels[caller] : -1);
  if (playingA && s.champ !== caller && ++s.fails[caller] === 3) {
    s.fails[caller] = 0;
    s.levels[caller] = 0;
  }
  if (s.champ !== undefined) s.fails[s.champ] = 0;
  return step;
}
export function start(level: number, prior: number[] = []): Game {
  const g: Game = {
    level,
    hands: deal(level),
    turn: random(4),
    order: [],
    passes: [],
    tribute: [],
    note: "随机先手",
  };
  if (prior.length) prepareTribute(g, prior);
  return g;
}
export function prepareTribute(g: Game, prior: number[]) {
  const [first, second, third, last] = prior,
    dual = first % 2 === second % 2;
  const donors = dual ? [third, last] : [last];
  const val = (c: number) => power(rank(c), g.level);
  if (
    donors.flatMap((i) => g.hands[i]).filter((c) => rank(c) === 14).length === 2
  ) {
    g.turn = first;
    g.note = "抗贡，头游先出";
    return;
  }
  const offers = donors.map((from) => ({
    from,
    give: g.hands[from]
      .filter((c) => !wild(c, g.level))
      .sort((a, b) => val(b) - val(a))[0],
  }));
  offers.sort(
    (a, b) =>
      val(b.give) - val(a.give) ||
      ((a.from + 4 - first) % 4) - ((b.from + 4 - first) % 4),
  );
  g.turn = offers[0].from;
  g.tribute = offers.map((o, i) => ({ ...o, to: i ? second : first }));
  g.note = "进贡者先出";
}
export function returns(g: Game, i: number) {
  if (!g.tribute.some((t) => t.to === i && t.back === undefined)) return [];
  const hand = g.hands[i],
    low = hand.filter((c) => rank(c) <= 8);
  if (low.length) return low;
  const p = hand.map((c) => power(rank(c), g.level));
  return hand.filter((_, j) => p[j] === Math.min(...p));
}
export function giveBack(g: Game, i: number, c: number) {
  check(returns(g, i).includes(c), "请选择可还贡的牌");
  const t = g.tribute.find((t) => t.to === i)!;
  t.back = c;
  g.hands[i][g.hands[i].indexOf(c)] = t.give;
  g.hands[t.from][g.hands[t.from].indexOf(t.give)] = c;
  for (const seat of [i, t.from])
    g.hands[seat].sort(
      (a, b) => power(rank(b), g.level) - power(rank(a), g.level),
    );
}

// Use the chosen sequence, including low ace and the slots filled by wild cards.
function displayOrder(cards: number[], level: number, shape: Shape) {
  const copies =
    shape.kind === "三连对"
      ? 2
      : shape.kind === "钢板"
        ? 3
        : ["顺子", "同花顺"].includes(shape.kind)
          ? 1
          : 0;
  if (!copies) return cards;
  const pool = cards.slice();
  return cards.map((_, index) => {
    const value = (shape.value + Math.floor(index / copies) + 12) % 13;
    const at = pool.findIndex((c) => rank(c) === value && !wild(c, level));
    return pool.splice(
      at < 0 ? pool.findIndex((c) => wild(c, level)) : at,
      1,
    )[0];
  });
}
function next(g: Game, seat: number) {
  do {
    seat = (seat + 1) % 4;
  } while (!g.hands[seat].length);
  return seat;
}
export function choices(g: Game, i: number, cards: number[]) {
  check(
    g.turn === i &&
      g.order.length < 4 &&
      !g.tribute.some((t) => t.back === undefined),
    "尚未轮到你",
  );
  check(
    Array.isArray(cards) &&
      cards.length <= 10 &&
      new Set(cards).size === cards.length &&
      cards.every((c) => g.hands[i].includes(c)),
    "手牌无效",
  );
  return shapes(cards, g.level, g.last?.shape);
}
export function play(g: Game, i: number, cards: number[], label?: string) {
  const opts = choices(g, i, cards);
  if (!cards.length) {
    check(g.last, "领出时不能不出");
    g.passes.push(i);
    const leader = g.last.seat;
    if (
      g.hands.every((h, j) => !h.length || j === leader || g.passes.includes(j))
    ) {
      g.turn = g.hands[leader].length ? leader : (leader + 2) % 4;
      g.note = g.turn === leader ? "重新领出" : "队友接风";
      delete g.last;
      g.passes = [];
    } else g.turn = next(g, i);
    return;
  }
  const shape =
    opts.length === 1 ? opts[0] : opts.find((o) => o.label === label);
  check(shape, "牌型无效或压不过上家");
  g.hands[i] = g.hands[i].filter((c) => !cards.includes(c));
  g.last = { seat: i, cards: displayOrder(cards, g.level, shape), shape };
  g.passes = [];
  g.note = "";
  if (!g.hands[i].length) {
    g.order.push(i);
    if (
      g.order.length === 3 ||
      (g.order.length === 2 && g.order[0] % 2 === i % 2)
    ) {
      g.order.push(...[0, 1, 2, 3].filter((j) => !g.order.includes(j)));
      g.turn = -1;
      return;
    }
  }
  g.turn = next(g, i);
}
