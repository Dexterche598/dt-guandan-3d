import { useLayoutEffect, useRef } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { useStore } from "zustand";
import { cloth, paths, suits, suitsOrder } from "../web/kit.js";
import { createLobby, views, type View } from "./store";

export function Icon({ name }: { name: keyof typeof paths | number }) {
  const filled = typeof name === "number";
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke={filled ? undefined : "currentColor"}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={filled ? suits[name] : paths[name]} />
    </svg>
  );
}

function Lobby({
  home,
  model,
}: {
  home: HTMLElement;
  model: ReturnType<typeof createLobby>;
}) {
  const { theme, joining, view, available } = useStore(model.store);
  const visit = useRef<HTMLButtonElement>(null);
  const exit = useRef<HTMLButtonElement>(null);
  const wasActive = useRef(false);
  const active = !!view;
  useLayoutEffect(() => {
    home.classList.toggle("touring", active);
    if (active) exit.current?.focus();
    else if (wasActive.current) visit.current?.focus();
    wasActive.current = active;
    return () => {
      home.classList.remove("touring");
    };
  }, [home, active]);
  return (
    <>
      <div className="gallery" aria-hidden="true">
        <div className="reverse" />
        <div className="print second">
          <span>
            K<Icon name={theme === 1 ? 0 : 1} />
          </span>
        </div>
        <div className="print cover">
          <div className="scenery">
            <div className="hero" />
          </div>
          <span className="index">
            A<Icon name={theme} />
          </span>
          <span className="index inverted">
            A<Icon name={theme} />
          </span>
          <div id="signature">{cloth[theme]}</div>
        </div>
      </div>
      <header>
        <label className="profile">
          <span className="portrait" />
          <input
            id="nickname"
            maxLength={14}
            aria-label="昵称"
            placeholder="输入昵称"
            autoComplete="nickname"
          />
          <span>
            <Icon name="edit" />
          </span>
        </label>
        <button
          id="visit"
          ref={visit}
          hidden={!available}
          disabled={joining}
          onClick={() => model.show("room")}
        >
          <span>
            <Icon name="eye" />
          </span>
          查看牌室
        </button>
        <button data-action="settings" aria-label="设置">
          <Icon name="settings" />
        </button>
      </header>
      <div className="menu">
        <div className="edition" />
        <h1>
          放课后<span>掼蛋</span>
        </h1>
        <div className="caption">After School Guandan</div>
        <button
          id="create"
          className="ticket primary"
          data-action="create"
          disabled={joining}
        >
          <span>
            <Icon name="plus" />
          </span>
          创建房间
          <span>
            <Icon name="right" />
          </span>
        </button>
        <button
          id="join"
          className="ticket"
          data-action="join"
          disabled={joining}
        >
          <span>
            <Icon name="door" />
          </span>
          加入房间
        </button>
      </div>
      <footer>
        <div className="switchLabel">绒布颜色</div>
        <div id="themes">
          {suitsOrder.map((s) => (
            <button
              key={s}
              className={"theme suit" + s}
              aria-pressed={theme === s}
              data-action={"theme:" + s}
            >
              <i>
                <Icon name={s} />
              </i>
              <Icon name={s} />
              <span>{cloth[s]}</span>
            </button>
          ))}
        </div>
      </footer>
      <section id="tour" aria-label="查看牌室" hidden={!active}>
        <button id="backHome" ref={exit} onClick={() => model.show(null)}>
          <span>
            <Icon name="back" />
          </span>
          返回大厅
        </button>
        <div role="group" aria-label="观察位置">
          {(Object.keys(views) as View[]).map((k) => (
            <button
              key={k}
              data-view={k}
              aria-pressed={view === k}
              onClick={() => model.show(k)}
            >
              {views[k]}
            </button>
          ))}
        </div>
      </section>
    </>
  );
}

export function mountLobby(home: HTMLElement, theme: number) {
  const model = createLobby(theme);
  const root = createRoot(home);
  // The shared room controller reads the nickname input on the same tick.
  flushSync(() => root.render(<Lobby home={home} model={model} />));
  home.dataset.client = "react";
  return model.controls;
}
