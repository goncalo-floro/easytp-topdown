// O site a testar: uma pasta servida aqui, um comando que o abre, ou um endereço que já existe.
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { brief } from "./brief.mjs";

const TYPES = { html: "text/html; charset=utf-8", css: "text/css; charset=utf-8", js: "text/javascript; charset=utf-8", mjs: "text/javascript; charset=utf-8", json: "application/json", svg: "image/svg+xml", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", avif: "image/avif", ico: "image/x-icon", woff: "font/woff", woff2: "font/woff2", mp4: "video/mp4", webm: "video/webm", mp3: "audio/mpeg", ogg: "audio/ogg", wav: "audio/wav", wasm: "application/wasm", txt: "text/plain; charset=utf-8", xml: "application/xml", webmanifest: "application/manifest+json", pdf: "application/pdf" };
const sleep = ms => new Promise(r => setTimeout(r, ms)), WINDOWS = process.platform === "win32";

/** Sem "site" na lista, descobre-o: o que se faz com npm run build, ou a pasta que tem um index.html. */
export function guess(root) {
  const read = f => { try { return JSON.parse(readFileSync(f, "utf8")); } catch { return null; } };
  if (read(path.join(root, "package.json"))?.scripts?.build) return { build: "npm run build", folder: "?" };
  return { folder: [".", "docs", "public", "site", "www", "dist"].find(f => existsSync(path.join(root, f, "index.html"))) ?? "." };
}
function shell(command, cwd, quiet) {
  const child = spawn(command, { cwd, shell: true, detached: !WINDOWS, env: { ...process.env, FORCE_COLOR: "0", BROWSER: "none" }, stdio: ["ignore", "pipe", "pipe"] }); child.log = "";
  for (const s of [child.stdout, child.stderr]) s.on("data", d => { child.log = (child.log + d).slice(-200000); });
  child.stop = () => { if (child.exitCode !== null) return; try { WINDOWS ? spawn("taskkill", ["/pid", child.pid, "/T", "/F"]) : process.kill(-child.pid, "SIGTERM"); } catch { /* já acabou */ } };
  child.done = new Promise(r => { child.on("close", r); child.on("error", () => r(1)); });
  return child;
}
export async function open(site, root, say, change = null) { // change: { file, text } serve um ficheiro mexido, para experimentar os testes
  const given = site ?? guess(root), base = `/${(given.base ?? "").replace(/^\/|\/$/g, "")}/`.replace("//", "/");
  if (given.build && !change) {
    const child = shell(given.build, root), code = await child.done;
    if (code) throw new Error(`${say("falhou", "failed")}: ${given.build}\n${brief(child.log)}`);
  }
  if (given.url) {
    let child = null; const url = given.url.replace(/\/?$/, "/");
    if (given.start) {
      child = shell(given.start, root); let ended = false; child.done.then(() => { ended = true; }); process.on("exit", child.stop);
      for (let i = 0; ; i++) { try { await fetch(url, { signal: AbortSignal.timeout(5000) }); break; } catch { if (ended || i > 300) { child.stop(); throw new Error(`${given.start}: ${ended ? say("parou", "stopped") : say(`não respondeu em ${url}`, `didn't answer at ${url}`)}\n${brief(child.log)}`); } await sleep(200); } }
    }
    return { url, close: () => child?.stop() };
  }
  const name = given.folder === "?" || !given.folder ? ["dist", "build", "out", "_site", "public"].find(f => existsSync(path.join(root, f, "index.html"))) : given.folder, folder = name && path.resolve(root, name);
  if (!folder || !existsSync(path.join(folder, "index.html"))) throw new Error(say(`Não encontro o index.html do site em ${folder ?? root}. Diz onde está em "site" (ver o README)`, `Can't find the site's index.html in ${folder ?? root}. Say where it is in "site" (see the README)`));
  const at = url => { // o mesmo que o GitHub Pages: /sobre serve sobre.html
    const full = path.join(folder, url); if (full !== folder && !full.startsWith(folder + path.sep)) return null;
    for (const f of url.endsWith("/") ? [path.join(full, "index.html")] : [full, `${full}.html`]) if (existsSync(f) && statSync(f).isFile()) return f;
    return existsSync(full) && statSync(full).isDirectory() ? "folder" : null;
  };
  const server = createServer((request, response) => {
    let url; try { url = decodeURIComponent(new URL(request.url, "http://x").pathname); } catch { response.writeHead(400).end(); return; }
    const inside = url.startsWith(base) ? url.slice(base.length - 1) : null, file = inside && at(inside);
    if (file === "folder") return response.writeHead(301, { location: `${url}/` }).end();
    const lost = path.join(folder, "404.html"), body = file ?? (existsSync(lost) ? lost : null);
    const data = body ? change && path.resolve(body) === change.file ? Buffer.from(change.text) : readFileSync(body) : Buffer.from("404"), type = body ? TYPES[path.extname(body).slice(1).toLowerCase()] ?? "application/octet-stream" : "text/plain", range = file && /^bytes=(\d+)-(\d*)$/.exec(request.headers.range ?? "");
    if (range) { const from = +range[1], to = Math.min(range[2] ? +range[2] : Infinity, data.length - 1); return response.writeHead(206, { "content-type": type, "content-range": `bytes ${from}-${to}/${data.length}`, "accept-ranges": "bytes" }).end(data.subarray(from, to + 1)); }
    response.writeHead(file ? 200 : 404, { "content-type": type, "cache-control": "no-store" }).end(data);
  });
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  return { url: `http://127.0.0.1:${server.address().port}${base}`, folder, close: () => { server.closeAllConnections(); server.close(); } };
}
