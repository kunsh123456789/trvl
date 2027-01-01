// Serves artifact/dist under the same kind of content policy a Claude artifact has, with stand-in photo storage.
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
const types = { html: "text/html", js: "text/javascript", css: "text/css", json: "application/json", csv: "text/csv", jpg: "image/jpeg" }, blobs = new Map();
const policy = "default-src 'none'; script-src 'self' 'unsafe-inline' blob:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com data:; img-src 'self' data: blob:; connect-src 'self'; worker-src 'self' blob:";
createServer(async (req, res) => {
  const path = new URL(req.url, "http://x").pathname;
  if (path === "/_put") { const parts = []; for await (const c of req) parts.push(c); const id = `asset${blobs.size + 1}`; blobs.set(id, Buffer.concat(parts)); return res.end(id); }
  if (path === "/_blob/seed") return res.writeHead(200, { "content-type": "image/jpeg" }).end(readFileSync("public/demo/venice.jpg"));
  if (path.startsWith("/_blob/")) { const b = blobs.get(path.slice(7)); return res.writeHead(b ? 200 : 404, { "content-type": "image/jpeg" }).end(b); }
  try { const f = path === "/" ? "/index.html" : path, body = readFileSync(`artifact/dist${f.replaceAll("..", "")}`); res.writeHead(200, { "content-type": types[f.split(".").pop()] ?? "application/octet-stream", "content-security-policy": policy }).end(body); }
  catch { res.writeHead(404).end(); }
}).listen(3200);
