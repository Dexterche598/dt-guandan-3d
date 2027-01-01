import { icon, tool, button as btn, esc, Card } from "./kit.js";
import { rank, ranks } from "./rules.js";
import { choices, cameraOptions } from "./preferences.js";
import { seatInfo, team, difficulties } from "./hud-model.js";
export function mountDisplay(room, loading) {
  function settings(target, pref) {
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

    target.innerHTML =
      Object.entries(choices)
        .map(([id, [label, values]]) => select(id, label, values))
        .join("") +
      (cameraOptions
        .map(
          ([id, label, min, max, unit]) =>
            '<label class="lens">' +
            label +
            '<input type="range" step="0.1" min="' +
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
  }
  function draw({ state, code: key, smart, connected }) {
    const r = state,
      g = r.game,
      i = r.me,
      a = g?.turn >= 0,
      awaiting = a && g.tribute.some((t) => t.back == null),
      l = g?.level ?? r.level,
      last = r.history.at(-1),
      side = Math.max(0, i) % 2;
    const mine = () => !awaiting && g.turn === i;
    const who = (j) => esc(r.players[j]?.name || "空位");
    function seat(j) {
      const p = r.players[j],
        { pos, turn, label, status, backs } = seatInfo(state, j);
      return (
        '<div class="player ' +
        pos +
        (turn ? " turn" : "") +
        (!p ? " vacant" : "") +
        '">' +
        (p
          ? '<div class="portrait">' +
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
        (p ? "<span>" + status + "</span>" : btn("sit:" + j, "入座", "plus")) +
        "</div>" +
        (backs
          ? '<div class="backs" aria-hidden="true">' +
            "<i></i>".repeat(backs) +
            "</div>"
          : "") +
        "</div>"
      );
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
      '</span><span id="network" role="status">' +
      icon("network") +
      "<span>" +
      (connected ? "在线" : "重连中") +
      "</span>" +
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
          "<p>" +
          last.order.map((j) => esc(last.names[j])).join(" → ") +
          "</p>";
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
          '<div class="center tribute"><b>进贡与还贡</b>' +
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
              g.last.cards.map((c, k) => Card(c, l, { index: k })).join("") +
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
            : g.autoPass
              ? "<span>" + (mine() ? "我" : who(g.turn)) + " · 要不起</span>"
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
        btn("smart", smart ? "还原" : "理牌") +
        tool("clear", "清空选择", "undo") +
        tool("rows", "切换单双排", "cards") +
        "</div>";

    room.innerHTML = html;
  }
  return {
    settings,
    draw,
    clear: () => room.replaceChildren(),
    closeSettings() {},
    progress(message, step) {
      loading.textContent = (step ? step + " / 3  " : "") + message;
    },
  };
}
