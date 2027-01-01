// Local and LAN development adapter. Node 24+, no cloud credentials.
import { createServer } from "node:http";
import { createReadStream } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { WebSocketServer } from "ws";
import {
  botDelay,
  turnKey,
  botSeat,
  botStep,
  code,
  create,
  project,
  processMessage,
} from "./room.ts";
export function server(file = "dt.sqlite", { client = false } = {}) {
  const db = new DatabaseSync(file);
  db.exec(
    "CREATE TABLE IF NOT EXISTS rooms(id TEXT PRIMARY KEY, data TEXT, updated INTEGER)",
  );
  const read = db.prepare("SELECT data FROM rooms WHERE id=?");
  const save = db.prepare("INSERT OR REPLACE INTO rooms VALUES(?,?,?)");
  const write = (k, r) => save.run(k, JSON.stringify(r), Date.now());
  const sockets = new WebSocketServer({ noServer: true, maxPayload: 4096 });
  const clients = (k) =>
    [...sockets.clients].filter(
      (s) => s.room === k && s.id && s.readyState === 1,
    );
  const online = (k) => new Set(clients(k).map((s) => s.id));
  const turns = new Map();
  function broadcast(k, r) {
    const ids = online(k);
    for (const s of clients(k)) s.send(JSON.stringify(project(r, s.id, ids)));
    const key = botSeat(r, ids) < 0 ? null : turnKey(r);
    if (turns.get(k)?.key === key) return;
    clearTimeout(turns.get(k)?.timer);
    if (key === null) {
      turns.delete(k);
    } else {
      turns.set(k, {
        key,
        timer: setTimeout(() => {
          if (turns.get(k)?.key !== key) return;
          turns.delete(k);
          const row = read.get(k);
          if (!row) return;
          const draft = botStep(JSON.parse(row.data), online(k));
          if (draft) {
            write(k, draft);
            broadcast(k, draft);
          }
        }, botDelay),
      });
    }
  }
  const http = createServer((req, res) => {
    const path = req.url.split("?")[0];
    if (path === "/api/create" && req.method === "POST") {
      let k = code();
      while (read.get(k)) k = code();
      write(k, create());
      res.end(k);
      return;
    }
    const mime =
      {
        "/": "text/html",
        "/index.html": "text/html",
        "/art/credits.html": "text/html",
        "/licenses.md": client ? "text/plain" : null,
        "/three-license.txt": client ? "text/plain" : null,
        "/style.css": "text/css",
      }[path] ||
      (client && /^\/assets\/[a-zA-Z0-9_-]+\.(js|css)$/.test(path)
        ? path.endsWith(".css")
          ? "text/css"
          : "text/javascript"
        : !client && /^\/[a-z-]+\.js$/.test(path)
          ? "text/javascript"
          : /^\/art\/[a-z0-9_-]+\.(webp|jpg|png|svg|woff2|glb)$/.test(path)
            ? {
                glb: "model/gltf-binary",
                jpg: "image/jpeg",
                webp: "image/webp",
                png: "image/png",
                svg: "image/svg+xml",
                woff2: "font/woff2",
              }[path.split(".").pop()]
            : null);
    if (!mime || typeof mime !== "string") {
      res.writeHead(404).end();
      return;
    }
    res.setHeader(
      "Content-Type",
      mime.startsWith("text/") ? mime + "; charset=utf-8" : mime,
    );
    // Stream large GLBs without blocking WS turns or buffering a copy per seat.
    const file = createReadStream(
      new URL(
        (client ? "../dist/client/" : "../web/") +
          (path === "/" ? "index.html" : path.slice(1)),
        import.meta.url,
      ),
    );
    file.on("error", () => {
      if (res.headersSent) res.destroy();
      else res.writeHead(404).end();
    });
    res.on("close", () => file.destroy());
    file.pipe(res);
  });
  http.on("upgrade", (req, sock, head) => {
    const k = /^\/ws\/(\d{6})$/.exec(req.url)?.[1];
    if (
      !k ||
      (req.headers.origin &&
        req.headers.origin !== "http://" + req.headers.host)
    )
      return sock.destroy();
    sockets.handleUpgrade(req, sock, head, (s) => {
      s.room = k;
      if (!read.get(k)) {
        s.close(4004, "房间不存在");
        return;
      }
      s.on("error", () => {});
      s.on("message", (buf) => {
        try {
          const m = JSON.parse(buf.toString());
          const result = processMessage(
            JSON.parse(read.get(k).data),
            s.id,
            m,
            online(k),
          );
          if (result.reply) return s.send(JSON.stringify(result.reply));
          write(k, result.draft);
          if (!s.id) {
            for (const other of clients(k))
              if (other.id === m.id) other.close(4001, "已在其他页面恢复");
            s.id = m.id;
          }
          if (m.t === "leave") s.close(4000, "已退出");
          broadcast(k, result.draft);
        } catch (e) {
          s.send(JSON.stringify({ error: e.message }));
          if (!s.id) s.close(4003, "无法加入");
        }
      });
      s.on("close", () => {
        if (s.id && http.listening && read.get(k))
          broadcast(k, JSON.parse(read.get(k).data));
      });
    });
  });
  const cleanup = setInterval(() => {
    const old = db
      .prepare("SELECT id FROM rooms WHERE updated<?")
      .all(Date.now() - 7200000);
    for (const { id } of old)
      if (!clients(id).length)
        db.prepare("DELETE FROM rooms WHERE id=?").run(id);
  }, 60000);
  cleanup.unref();
  http.on("close", () => {
    clearInterval(cleanup);
    for (const { timer } of turns.values()) clearTimeout(timer);
    db.close();
  });
  return http;
}
if (import.meta.main) {
  const port = Number(process.env.PORT || 8788),
    host = process.env.HOST || "127.0.0.1";
  server("dt.sqlite", { client: process.argv.includes("--client") }).listen(
    port,
    host,
    () => console.log("放课后掼蛋 http://" + host + ":" + port),
  );
}
