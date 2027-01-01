import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import type { project } from "../src/room.ts";
import { Icon } from "./lobby";
import { Card, paths } from "../web/kit.js";
import { rank, ranks } from "../web/rules.js";
import { seatInfo, team, difficulties } from "../web/hud-model.js";
import { choices, cameraOptions, preferences } from "../web/preferences.js";

type Room = ReturnType<typeof project>;
type Game = NonNullable<Room["game"]>;
type Pref = ReturnType<typeof preferences>;
type Props = { state: Room; code: string; smart: boolean; connected: boolean };
function Settings({ pref }: { pref: Pref }) {
  function field(id: keyof typeof choices) {
    const [label, values] = choices[id];
    return (
      <label>
        {label}
        <select data-pref={id} defaultValue={String(pref[id])}>
          {values.map(([k, name]) => (
            <option key={String(k)} value={String(k)}>
              {name}
            </option>
          ))}
        </select>
      </label>
    );
  }
  return (
    <div className="settingsGrid">
      <section>
        <h3>对局偏好</h3>
        {field("theme")}
        {field("rows")}
        {field("seconds")}
        {field("motion")}
        {field("sound")}
        <p>提醒只在本机显示，超时不会自动出牌。</p>
      </section>
      <section>
        <h3>牌室与视角</h3>
        {field("spatial")}
        {field("shape")}
        {field("quality")}
        {cameraOptions.map(([id, label, min, max, unit]) => (
          <label key={id} className="lens">
            {label}
            <input
              type="range"
              data-pref={id}
              step="0.1"
              min={min}
              max={max}
              defaultValue={pref[id]}
            />
            <span>
              {pref[id]}
              {unit}
            </span>
          </label>
        ))}
        <p>拖动桌布调整视角，滚轮调整距离。</p>
      </section>
      <div className="settingsActions">
        <button data-action="credits">素材说明</button>
        <button data-action="resetCamera">
          <Icon name="undo" />
          重置视角
        </button>
      </div>
    </div>
  );
}
function Tool({
  action,
  title,
  icon,
}: {
  action: string;
  title: string;
  icon: keyof typeof paths;
}) {
  return (
    <button data-action={action} aria-label={title} title={title}>
      <Icon name={icon} />
    </button>
  );
}
function Seat({ r, j }: { r: Room; j: number }) {
  const p = r.players[j],
    { pos, turn, label, status, backs } = seatInfo(r, j);
  return (
    <div
      className={["player", pos, turn ? "turn" : "", p ? "" : "vacant"].join(
        " ",
      )}
    >
      <div className="portrait">
        {!p && <Icon name={j} />}
        {p?.bot && (
          <span className="botTag" aria-label="机器人" title="机器人">
            AI · {difficulties[r.difficulty]}
          </span>
        )}
        {turn && (
          <>
            <svg className="ring" viewBox="0 0 100 100">
              <circle pathLength="100" cx="50" cy="50" r="47" />
            </svg>
            <time />
          </>
        )}
      </div>
      <div className="info">
        <div>
          <b>{p?.name || "空位"}</b>
          <small className={"team" + (j % 2)}>{label}</small>
        </div>
        {p ? (
          <span>{status}</span>
        ) : (
          <button data-action={"sit:" + j}>
            <Icon name="plus" />
            入座
          </button>
        )}
      </div>
      {backs > 0 && (
        <div className="backs" aria-hidden="true">
          {Array.from({ length: backs }, (_, k) => (
            <i key={k} />
          ))}
        </div>
      )}
    </div>
  );
}
function Waiting({ r }: { r: Room }) {
  const last = r.history.at(-1),
    host = r.me >= 0 && r.host === r.me;
  const result = r.game && last;
  return (
    <div className="center wait">
      <h2>
        {result
          ? r.score.champ != null
            ? team(r.score.champ) + "过 A 成功"
            : team(result.order[0]) +
              "获胜" +
              (r.mode === "match"
                ? " · 下副打 " + ranks[r.score.levels[result.order[0] % 2]]
                : "")
          : "等待开场"}
      </h2>
      {result ? (
        <p className="finish">
          {result.order.map((j) => result.names[j]).join(" → ")}
        </p>
      ) : (
        host && (
          <div className="setup">
            <select
              id="mode"
              aria-label="模式"
              key={r.mode}
              defaultValue={r.mode}
            >
              <option value="match">完整升级</option>
              <option value="single">单局</option>
            </select>
            {r.mode === "single" && (
              <select
                id="level"
                aria-label="级牌"
                key={r.level}
                defaultValue={r.level}
              >
                {ranks.slice(0, 13).map((x, j) => (
                  <option key={j} value={j}>
                    打 {x}
                  </option>
                ))}
              </select>
            )}
          </div>
        )
      )}
      <p>
        {r.players.filter((p) => p?.online && p.ready).length} / 4 已准备 ·{" "}
        {r.viewers.length} 人观战
      </p>
      <div className="buttons">
        <button data-action="invite">
          <Icon name="copy" />
          邀请
        </button>
        {host && r.players.some((p) => !p || p.bot) && (
          <button data-action="bots">
            <Icon name="bot" />
            机器人
          </button>
        )}
        {r.me >= 0 && (
          <button className="primary" data-action="ready">
            <Icon name="check" />
            {r.players[r.me]?.ready
              ? "取消准备"
              : result
                ? "准备下一副"
                : "准备"}
          </button>
        )}
      </div>
    </div>
  );
}
function Round({ r, g }: { r: Room; g: Game }) {
  const tribute = g.tribute.some((t) => t.back == null),
    mine = g.turn === r.me,
    who = (j: number) => r.players[j]?.name || "空位";
  return (
    <>
      {tribute ? (
        <div className="center tribute">
          <b>{g.allowed.length ? "请选一张亮起的手牌还贡" : "进贡与还贡"}</b>
          {g.tribute.map((t) => (
            <p key={t.from}>
              <span className="giver" title={who(t.from)}>
                {who(t.from)}
              </span>{" "}
              →{" "}
              <span className="giver" title={who(t.to)}>
                {who(t.to)}
              </span>{" "}
              ·{" "}
              {["黑 JOKER", "红 JOKER"][rank(t.give) - 13] ??
                ranks[rank(t.give)]}{" "}
              {t.back == null ? <strong>等待还贡</strong> : "已还"}
            </p>
          ))}
        </div>
      ) : (
        <div className="center playzone">
          {g.last ? (
            <>
              {/* Only the shared physical-card printer emits markup. */}
              <div
                className="played"
                key={g.last.cards.join()}
                dangerouslySetInnerHTML={{
                  __html: g.last.cards
                    .map((c, index) => Card(c, g.level, { index }))
                    .join(""),
                }}
              />
              <div className="lastlabel">
                {who(g.last.seat)} · {g.last.shape.label}
              </div>
            </>
          ) : (
            <>
              <h2>{mine ? "请你领出" : who(g.turn) + " 领出"}</h2>
              <p>{g.note}</p>
            </>
          )}
        </div>
      )}
      {r.me >= 0 && (
        <div className="actions">
          {tribute ? (
            g.allowed.length ? (
              <button data-action="return" className="primary ticket">
                还贡
              </button>
            ) : (
              <span>等待其他人还贡</span>
            )
          ) : g.autoPass ? (
            <span>{mine ? "我" : who(g.turn)} · 要不起</span>
          ) : mine ? (
            <>
              <button data-action="pass" className="quiet">
                不出
              </button>
              <button data-action="hint">
                <Icon name="hint" />
                提示
              </button>
              <button data-action="play" className="primary ticket">
                出牌
              </button>
            </>
          ) : (
            <span>等待 {who(g.turn)} 出牌</span>
          )}
        </div>
      )}
    </>
  );
}
function Hud({ state: r, code, smart, connected }: Props) {
  const g = r.game && r.game.turn >= 0 ? r.game : null,
    side = Math.max(0, r.me) % 2,
    live = g && r.me >= 0;
  return (
    <>
      <nav>
        {!live && <Tool action="leave" title="退出房间" icon="back" />}
        <button data-action="invite" title="复制邀请链接">
          房间 {code}
          <Icon name="copy" />
        </button>
        <div className="score">
          {r.mode === "single"
            ? "单局"
            : [side, 1 - side].map((j, n) => (
                <span key={j} className={"team" + j}>
                  {r.me < 0 ? team(j) : n ? "对方" : "我方"}{" "}
                  <b>{ranks[r.score.levels[j]]}</b>
                </span>
              ))}
        </div>
        <span className="spacer" />
        <span className="level">
          本局 <Icon name={1} />
          {ranks[r.game?.level ?? r.level]}
        </span>
        <span id="network" role="status">
          <Icon name="network" />
          <span>{connected ? "在线" : "重连中"}</span>
        </span>
        <Tool action="chat" title="聊天" icon="chat" />
        <Tool action="records" title="战绩与观战" icon="stats" />
        <Tool action="settings" title="设置" icon="settings" />
      </nav>
      <section className={"arena " + (live ? "live" : "waiting")}>
        <div className="felt">
          <div className="inlay">
            <div className="mark">放课后掼蛋</div>
          </div>
        </div>
        {r.players.map((_, j) => (
          <Seat key={j} j={j} r={r} />
        ))}
        {g ? <Round r={r} g={g} /> : <Waiting r={r} />}
      </section>
      {live && (
        <>
          <div className="hand" aria-label="我的手牌" />
          <div className="handtools">
            <button data-action="smart">{smart ? "还原" : "理牌"}</button>
            <Tool action="clear" title="清空选择" icon="undo" />
            <Tool action="rows" title="切换单双排" icon="cards" />
          </div>
        </>
      )}
    </>
  );
}
export function mountDisplay(room: HTMLElement, loading: HTMLElement) {
  const hud = createRoot(room),
    status = createRoot(loading);
  let settings: Root | undefined;
  room.dataset.client = "react";
  return {
    // Commit before the shared controller measures the hand and projects seat anchors.
    draw(props: Props) {
      flushSync(() => hud.render(<Hud {...props} />));
    },
    clear() {
      flushSync(() => hud.render(null));
    },
    settings(target: HTMLElement, pref: Pref) {
      settings = createRoot(target);
      flushSync(() => settings?.render(<Settings pref={pref} />));
    },
    closeSettings() {
      settings?.unmount();
      settings = undefined;
    },
    progress(message: string, step: number) {
      status.render(
        message ? (
          <>
            {step > 0 && <b>{step} / 3</b>}
            {message}
          </>
        ) : null,
      );
    },
  };
}
