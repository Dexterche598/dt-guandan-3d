export const team = (j) => (j % 2 ? "红队" : "蓝队");
export const difficulties = { easy: "简单", normal: "普通", hard: "困难" };
export function seatInfo(state, j) {
  const active = () => state.game?.turn >= 0;
  const pending = () =>
    active() && state.game.tribute.some((t) => t.back == null);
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
    : turn && g.autoPass
      ? "要不起"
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
        : g.remaining[j] <= 10
          ? g.remaining[j]
          : null
      : null;
  const label =
    me < 0 ? team(j) : isMe ? "我" : (me + 2) % 4 === j ? "队友" : "对手";
  const count =
    rest != null ? rest : active() && !g.order.includes(j) ? "10+" : null;
  return {
    pos,
    turn,
    label,
    status:
      (!active() && host === j ? "房主 · " : "") +
      status +
      (count !== null ? " · " + count + " 张" : ""),
    backs:
      p && active() && !g.order.includes(j) && !isMe
        ? Math.min(3, rest ?? 3)
        : 0,
  };
}
