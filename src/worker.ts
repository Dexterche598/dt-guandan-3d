import { DurableObject } from "cloudflare:workers";
import {
  botDelay,
  turnKey,
  botSeat,
  botStep,
  code,
  create,
  processMessage,
  project,
  type Room,
} from "./room.ts";
type Env = { ROOMS: DurableObjectNamespace<Table> };
export default {
  async fetch(req: Request, env: Env) {
    const url = new URL(req.url),
      path = url.pathname;
    const room = (k: string) => env.ROOMS.get(env.ROOMS.idFromName(k));
    if (req.headers.has("Origin") && req.headers.get("Origin") !== url.origin)
      return new Response(null, { status: 403 });
    if (path === "/api/create" && req.method === "POST") {
      for (let i = 0; i < 5; i++) {
        const k = code();
        if ((await room(k).fetch(req.clone())).ok) return new Response(k);
      }
      return new Response(null, { status: 503 });
    }
    const k = /^\/ws\/(\d{6})$/.exec(path)?.[1];
    if (k && req.headers.get("Upgrade")?.toLowerCase() === "websocket")
      return room(k).fetch(req);
    return new Response(null, { status: 404 });
  },
};
const expiry = 7200000;
export class Table extends DurableObject<Env> {
  get state() {
    return this.ctx.storage.kv.get<Room>("room");
  }
  get peers() {
    return this.ctx
      .getWebSockets()
      .filter((s) => s.readyState === 1 && s.deserializeAttachment());
  }
  get online() {
    return new Set<string>(this.peers.map((s) => s.deserializeAttachment()));
  }
  broadcast(r: Room) {
    const ids = this.online;
    for (const s of this.peers)
      s.send(JSON.stringify(project(r, s.deserializeAttachment(), ids)));
  }
  // Durable alarms survive hibernation. Chat and spectators must not
  // postpone an already scheduled turn.
  async schedule(r: Room) {
    if (botSeat(r, this.online) < 0) {
      this.ctx.storage.kv.delete("turnKey");
      return;
    }
    const key = turnKey(r);
    const due = Date.now() + botDelay;
    const alarm = await this.ctx.storage.getAlarm();
    if (
      alarm === null ||
      alarm > due ||
      this.ctx.storage.kv.get("turnKey") !== key
    ) {
      this.ctx.storage.kv.put("turnKey", key);
      this.ctx.storage.kv.put("botWake", true);
      await this.ctx.storage.setAlarm(due);
    }
  }
  async fetch(req: Request) {
    if (req.method === "POST") {
      if (this.state) return new Response(null, { status: 409 });
      this.ctx.storage.kv.put("room", create());
      await this.ctx.storage.setAlarm(Date.now() + expiry);
      return new Response("ok");
    }
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1]);
    if (!this.state) pair[1].close(4004, "房间不存在");
    return new Response(null, { status: 101, webSocket: pair[0] });
  }
  async webSocketMessage(s: WebSocket, data: string | ArrayBuffer) {
    const id = s.deserializeAttachment();
    try {
      const r = this.state;
      if (!r || typeof data !== "string" || data.length > 4096)
        throw Error("房间或消息无效");
      const m = JSON.parse(data);
      const result = processMessage(r, id, m, this.online);
      if (result.reply) return s.send(JSON.stringify(result.reply));
      this.ctx.storage.kv.put("room", result.draft);
      if (!id) {
        for (const peer of this.peers)
          if (peer.deserializeAttachment() === m.id)
            peer.close(4001, "已在其他页面恢复");
        s.serializeAttachment(m.id);
      }
      if (m.t === "leave") s.close(4000, "已退出");
      this.broadcast(result.draft);
      if (m.t !== "chat") await this.schedule(result.draft);
    } catch (e) {
      s.send(JSON.stringify({ error: (e as Error).message }));
      if (!id) s.close(4003, "无法加入");
    }
  }
  async webSocketClose(s: WebSocket) {
    if (s.readyState < 2) s.close(1000);
    const r = this.state;
    if (!r) return;
    this.broadcast(r);
    if (!this.peers.length) {
      this.ctx.storage.kv.delete("botWake");
      await this.ctx.storage.setAlarm(Date.now() + expiry);
    }
  }
  async alarm() {
    // A turn alarm must never expire a room during a disconnect.
    if (!this.peers.length && !this.ctx.storage.kv.get("botWake"))
      return this.ctx.storage.deleteAll();
    const r = this.state;
    const draft = r && botStep(r, this.online);
    if (draft) {
      this.ctx.storage.kv.put("room", draft);
      this.broadcast(draft);
    }
    const again = !!draft && botSeat(draft, this.online) >= 0;
    this.ctx.storage.kv.put("turnKey", again ? turnKey(draft!) : "");
    this.ctx.storage.kv.put("botWake", again);
    await this.ctx.storage.setAlarm(Date.now() + (again ? botDelay : expiry));
  }
}
