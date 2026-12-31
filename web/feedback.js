const messages = {
  start: "正在启动三维牌室",
  walnut: "正在加载胡桃木牌桌",
  salon: "正在布置座椅与吊灯",
  case: "正在放置牌盒",
  tableFailed: "牌桌未载入，已使用简化场景",
  salonFailed: "家具未载入，已使用简化座椅",
  caseFailed: "牌盒未载入，可继续对局",
  lost: "三维画面中断，已切换兼容牌桌",
  unavailable: "无法启用 WebGL，已使用兼容牌桌",
};
export function feedback(render) {
  let connection = "",
    connectionTimer;
  let stage = "",
    lost = false,
    timer;
  function show() {
    clearTimeout(timer);
    if (connection) {
      render(connection, 0);
      return;
    }
    const current = lost ? "lost" : stage;
    const step = ["walnut", "salon", "case"].indexOf(current) + 1;
    render(messages[current] || "", step);
    if (current.endsWith("Failed") || current === "unavailable")
      timer = setTimeout(() => {
        stage = "";
        if (!connection) render("", 0);
      }, 5500);
  }
  return (event) => {
    if (["offline", "online", "leave"].includes(event)) {
      clearTimeout(connectionTimer);
      connection =
        event === "offline"
          ? "连接中断，正在重连…"
          : event === "online"
            ? "连接已恢复"
            : "";
      if (event === "online")
        connectionTimer = setTimeout(() => {
          connection = "";
          show();
        }, 1600);
      show();
      return;
    }
    if (event === "lost" || event === "restored") lost = event === "lost";
    else {
      stage = event;
      if (!event || event === "start") lost = false;
    }
    show();
  };
}

// Short filtered noise, synthesized locally after a user gesture.
export function cardSounds() {
  let context, buffer;
  return (kind) => {
    try {
      context ??= new AudioContext();
      if (context.state === "suspended") void context.resume().catch(() => {});
      if (!buffer) {
        buffer = context.createBuffer(
          1,
          Math.ceil(context.sampleRate * 0.09),
          context.sampleRate,
        );
        const data = buffer.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      }
      const source = context.createBufferSource(),
        filter = context.createBiquadFilter(),
        volume = context.createGain();
      source.buffer = buffer;
      filter.type = "bandpass";
      filter.frequency.value = kind === "play" ? 850 : 2200;
      const now = context.currentTime;
      volume.gain.setValueAtTime(0.12, now);
      volume.gain.exponentialRampToValueAtTime(
        0.0001,
        now + (kind === "play" ? 0.09 : 0.035),
      );
      source.connect(filter).connect(volume).connect(context.destination);
      source.start();
    } catch {
      /* Audio is optional on restricted browsers. */
    }
  };
}
