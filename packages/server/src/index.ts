import http from "node:http";
import { createReadStream, existsSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Server } from "colyseus";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { NinjaRoom } from "./NinjaRoom";

const port = Number(process.env.PORT ?? 2567);
// Bind every interface so container/host platforms can reach the port.
const host = process.env.HOST ?? "0.0.0.0";

const httpServer = http.createServer();
const transport = new WebSocketTransport({ server: httpServer });

const gameServer = new Server({ transport });
gameServer.define("ninja", NinjaRoom);

// The transport owns an Express app on this same port, so health checks and the
// built client can be served alongside the WebSocket endpoint.
const app = transport.getExpressApp();

/**
 * Express's own types are not resolvable from this package (it is a dependency
 * of the transport, not of us), so describe just the bits we use.
 */
interface MinimalRes {
  json: (body: unknown) => void;
  type: (contentType: string) => { send: (body: string) => void };
}

app.get("/healthz", (_req: unknown, res: MinimalRes) => {
  res.json({ ok: true, uptime: process.uptime() });
});

const clientDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../client/dist",
);

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
};

const indexHtml = path.join(clientDir, "index.html");

if (existsSync(indexHtml)) {
  // Single-service deploy: serve the built client from the same origin as the
  // WebSocket. No VITE_SERVER_URL needed, and no mixed-content/CORS to worry
  // about.
  app.use((req: http.IncomingMessage, res: http.ServerResponse, next: () => void) => {
    if (req.method !== "GET" && req.method !== "HEAD") return next();
    const urlPath = decodeURIComponent((req.url ?? "/").split("?")[0]);
    const file = path.join(clientDir, urlPath);
    const inside = file === clientDir || file.startsWith(clientDir + path.sep);
    if (inside && existsSync(file) && statSync(file).isFile()) {
      res.setHeader("content-type", MIME[path.extname(file)] ?? "application/octet-stream");
      return createReadStream(file).pipe(res);
    }
    // SPA fallback.
    res.setHeader("content-type", MIME[".html"]);
    return createReadStream(indexHtml).pipe(res);
  });
  console.log(`Serving the client build from ${clientDir}`);
} else {
  app.get("/", (_req: unknown, res: MinimalRes) => {
    res.type("text/plain").send("Night of the Ninja server is running.");
  });
}

gameServer
  .listen(port, host)
  .then(() => {
    console.log(`Night of the Ninja server listening on http://${host}:${port}`);
  })
  .catch((err) => {
    console.error("Failed to start server:", err);
    process.exit(1);
  });
