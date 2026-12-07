import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { handleRequest } from "./app.js";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const rootFiles = new Set([
  "account.html",
  "account.js",
  "api-client.js",
  "app.html",
  "app.js",
  "data.js",
  "index.html",
  "router.js",
  "styles.css",
  "utils.js",
]);
const mimeTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
};

async function serveStatic(req, res) {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
  } catch {
    res.writeHead(400).end();
    return;
  }
  const relativePath = pathname === "/" ? "index.html" : pathname.slice(1);
  const segments = relativePath.split("/");
  const allowed = segments.length === 1
    ? rootFiles.has(segments[0])
    : ["components", "views"].includes(segments[0]) && segments.slice(1).every((segment) => !segment.startsWith("."));
  const file = resolve(root, relativePath);
  if (!allowed || (file !== root && !file.startsWith(`${root}${sep}`))) {
    res.writeHead(404).end();
    return;
  }
  try {
    if (!(await stat(file)).isFile()) throw new Error("Not a file");
    res.writeHead(200, {
      "Content-Type": mimeTypes[extname(file).toLowerCase()] || "application/octet-stream",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    });
    if (req.method === "HEAD") res.end();
    else createReadStream(file).pipe(res);
  } catch {
    res.writeHead(404).end();
  }
}

const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || "127.0.0.1";
const server = createServer((req, res) => {
  if (new URL(req.url, "http://localhost").pathname.startsWith("/api/")) {
    handleRequest(req, res);
  } else if (req.method === "GET" || req.method === "HEAD") {
    serveStatic(req, res);
  } else {
    res.writeHead(405, { Allow: "GET, HEAD" }).end();
  }
});

server.listen(port, host, () => {
  console.log(`Mulanacious Budget development server: http://${host}:${port}`);
});
