// O que se confirma em qualquer página, sem escrever testes: anda pelo site todo a partir do início.
import { context } from "./steps.mjs";

/** Carrega em tudo o que abre e fecha: tem de abrir, de se ler, de caber, e de voltar a fechar. */
async function folds(page, add) {
  const at = page.url(), many = Math.min(12, await page.evaluate(() => __look.fold.list()));
  for (let i = 0; i < many; i++) {
    const what = await page.evaluate(n => __look.fold.name(n), i); if (!what) break;
    const press = async () => { const h = await page.evaluateHandle(n => __look.fold.element(n), i); await h.asElement()?.click({ timeout: 1500 }); await page.waitForTimeout(60); };
    try {
      const first = await page.evaluate(n => __look.fold.keep(n), i); await press(); if (page.url() !== at) { await page.goBack(); continue; }
      let now = await page.evaluate(() => __look.fold.now()); if (!first.on && !now.more || first.on && !now.less) { await page.waitForTimeout(400); now = await page.evaluate(() => __look.fold.now()); }
      if (!first.on && !now.more) { add("shut", what); continue; } if (first.on && !now.less) { add("stuck", what); continue; }
      if (now.on === first.on) add("aria", what);
      if (!first.on) for (const mode of ["light", "dark"]) { await page.emulateMedia({ colorScheme: mode }); await page.waitForTimeout(40); for (const f of await page.evaluate(() => __look.fold.check())) add(f.code, f.what, f.code === "contrast" ? { ...f, mode } : f); }
      await page.emulateMedia({ colorScheme: "light" });
      if (!now.ready || now.modal) { await page.keyboard.press("Escape"); if (!(await page.evaluate(() => __look.fold.now())).ready) { await page.reload(); } continue; }
      await press(); let end = await page.evaluate(() => __look.fold.now()); if (end.more || end.less) { await page.waitForTimeout(400); end = await page.evaluate(() => __look.fold.now()); }
      if (!first.on ? end.more : end.less) { add("stuck", what); await page.reload(); }
    } catch (e) { const over = /(<[^>]+>)[^\n]*intercepts pointer events/.exec(e.message); if (over) add("covered", what, { by: over[1] }); if (page.isClosed()) return; }
  }
}

const strip = u => u.split("#")[0], MOST = 60;
/** Visita uma página. Devolve o que está mal e para onde aponta. */
export async function visit(browser, at, o) {
  const { url, options, checks } = o;
  const ctx = await context(browser, options), page = await ctx.newPage(), found = [], urls = new Set(), add = (code, what, more = {}) => { if (!found.some(f => f.code === code && f.what === what)) found.push({ code, what, ...more }); };
  const errors = checks.includes("errors");
  page.on("dialog", d => d.accept().catch(() => {}));
  if (errors) page.on("pageerror", e => add("error", String(e.message ?? e).split("\n")[0].slice(0, 160)));
  page.on("console", m => { if (errors && m.type() === "error" && !/Failed to load resource|status of \d+/.test(m.text())) add("console", m.text().split("\n")[0].slice(0, 160)); });
  let open = 0, moved = Date.now(); page.on("request", () => { open++; moved = Date.now(); }); for (const e of ["requestfinished", "requestfailed"]) page.on(e, () => { open--; moved = Date.now(); });
  const quiet = async () => { const end = Date.now() + 3000; while (Date.now() < end && (open > 0 || Date.now() - moved < 120)) await page.waitForTimeout(30); };
  const lost = new Set(); // imagens de outros sites: só contam se responderam que não há
  page.on("response", r => { const u = r.url(); if (!u.startsWith(url) && r.status() >= 400) lost.add(u); if (!u.startsWith(url) || r.request().method() !== "GET") return; urls.add(strip(u.slice(url.length))); if (errors && r.status() >= 400 && r.request().resourceType() !== "document" && !/favicon\.ico$/.test(u)) add("file", u.slice(url.length - 1), { n: r.status() }); });
  try {
    const answer = await page.goto(url + at.slice(1), { waitUntil: "load", timeout: 30000 });
    if (answer && answer.status() >= 400) return { found: [{ code: "gone", what: at, n: answer.status() }], links: [], ids: [], lines: [], others: [], urls: [...urls] };
    await quiet();
    if (checks.includes("buttons")) (await page.evaluate(() => __look.dead())).forEach(f => add(f.code, f.what, f)); // já, antes de o próprio Playwright pôr quem ouça cliques na página
    await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight && y < 20000; y += innerHeight) { scrollTo(0, y); await new Promise(r => setTimeout(r, 25)); } scrollTo(0, 0); }); // as imagens que só carregam quando se chega lá
    await page.waitForFunction(() => [...document.images].every(i => i.complete || i.loading === "lazy"), null, { timeout: 4000 }).catch(() => {});
    const got = await page.evaluate(c => __look.read(c), checks); got.found.filter(f => f.code !== "picture" || !/^https?:/.test(f.what) || f.what.startsWith(url) || lost.has(f.what)).forEach(f => add(f.code, f.what, f));
    if (checks.includes("contrast")) for (const mode of ["light", "dark"]) { await page.emulateMedia({ colorScheme: mode }); await page.waitForTimeout(60); for (const f of await page.evaluate(() => __look.contrast())) add(f.code, f.what, { ...f, mode }); }
    if (checks.includes("phone")) { await page.emulateMedia({ colorScheme: "light" }); await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(80); if ((await page.evaluate(() => __look.wide())).length) await page.waitForTimeout(500); (await page.evaluate(() => __look.wide())).forEach(f => add(f.code, f.what, f)); }
    if (checks.includes("buttons") && o.safe) { for (const size of [{ width: 390, height: 844 }, { width: 1280, height: 800 }]) { await page.setViewportSize(size); await page.waitForTimeout(40); await folds(page, add); } }
    const home = u => u.startsWith(url) ? `~${u.slice(url.length)}` : `${u}/` === url ? "~" : u;
    return { ...got, found: found.filter(f => f.code !== "picture" || !found.some(o => o.code === "file" && o.what.endsWith(f.what.replace(/^[./]+/, "")))), links: got.links.map(l => ({ ...l, url: home(l.url) })), others: got.others.map(home), urls: [...urls] };
  } catch (e) { return { found: [...found, { code: "error", what: e.message.split("\n")[0].slice(0, 160) }], links: [], ids: [], lines: [], others: [], urls: [...urls] }; }
  finally { await ctx.close().catch(() => {}); }
}
/** Todas as páginas. remember(at) dá o resultado guardado, se nada mudou; keep(at, resultado) guarda-o. */
export async function crawl(browser, o) {
  const { url, list, checks, remember, keep, workers, status } = o, pages = new Map(), queue = [], skip = (list.skip ?? []).map(s => new RegExp(`^${s.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*")}$`)), started = new Set();
  const want = at => { at = at.split("?")[0].replace(/\/index\.html$/, "/"); if (started.has(at) || started.size >= MOST || skip.some(s => s.test(at))) return; started.add(at); queue.push(at); };
  const local = u => u.startsWith("~") ? `/${strip(u.slice(1))}`.replace(/\/index\.html(?=$|\?)/, "/") : null, // ~ é o endereço do site, que muda de cada vez
     page = at => /(\/|\.html?|\/[^./]*)$/.test(at.split("?")[0]);
  want("/"); (list.pages ?? []).forEach(p => want(p.startsWith("/") ? p : `/${p}`));
  let busy = 0, old = 0;
  await new Promise((done, fail) => { const next = () => { if (!queue.length && !busy) return done(); while (queue.length && busy < workers) { const at = queue.shift(); busy++; (async () => {
    let got = await remember(at); if (got) old++; else { got = await visit(browser, at, o); await keep(at, got); }
    pages.set(at, got); for (const l of [...got.links.map(l => l.url), ...got.others]) { const to = local(l); if (to && page(to)) want(to); }
  })().then(() => { busy--; next(); }, fail); } }; next(); });
  const problems = [];
  for (const [at, got] of pages) for (const f of got.found) problems.push({ ...f, at });
  if (checks.includes("links")) for (const [at, got] of pages) for (const l of got.links) {
    const to = local(l.url); if (!to) continue;
    const id = decodeURIComponent(l.url.split("#")[1] ?? ""), there = pages.get(to.split("?")[0]);
    if (there ? there.found.some(f => f.code === "gone") : (await status(to.slice(1))) >= 400) problems.push({ code: "link", what: to, text: l.text, at });
    else if (id && id !== "top" && there && !there.routes && !/[=/!:]/.test(id) && !there.ids.includes(id)) problems.push({ code: "anchor", what: `${to}#${id}`, text: l.text, at });
  }
  if (checks.includes("words")) for (const [at, got] of pages) for (const other of got.others) { // a mesma frase em duas línguas
    const to = local(other), there = to && pages.get(to); if (!there || !there.lang || there.lang.split("-")[0] === got.lang.split("-")[0] || at > to) continue;
    for (const t of got.lines.filter(t => there.lines.includes(t)).slice(0, 5)) problems.push({ code: "same", what: t.slice(0, 80), at, to });
  }
  // o mesmo menu tem de levar aos mesmos sítios em todas as páginas da mesma língua
  if (checks.includes("links")) { const menus = new Map(); for (const [at, got] of pages) for (const l of got.links) if (l.nav && l.text && l.url.startsWith("~")) { const key = `${got.lang}|${l.text}`, to = menus.get(key) ?? menus.set(key, new Map()).get(key), where = local(l.url) + (l.url.includes("#") ? `#${l.url.split("#")[1]}` : ""); to.set(where, (to.get(where) ?? new Set()).add(at)); }
    for (const [key, to] of menus) { const [most, ...rest] = [...to].sort((a, b) => b[1].size - a[1].size); if (rest.length === 1 && most[1].size >= 3 && rest[0][1].size === 1 && ![...rest[0][1]].some(at => most[1].has(at))) problems.push({ code: "astray", what: rest[0][0], text: key.split("|")[1], to: most[0], at: [...rest[0][1]][0] }); } }
  // a mesma página noutra língua: por hreflang, ou /x e /en/x
  if (checks.includes("words")) for (const [at, got] of pages) for (const code of ["pt", "en", "es", "fr", "de", "it"]) {
    const there = pages.get(`/${code}${at}`) ? `/${code}${at}` : /^\/[a-z]{2}\//.test(at) && at.slice(1, 3) < code && pages.get(`/${code}${at.slice(3)}`) ? `/${code}${at.slice(3)}` : null, twin = there && pages.get(there); if (!twin?.facts || !got.facts || !twin.lang || twin.lang.split("-")[0] === got.lang.split("-")[0] && !twin.found.some(f => f.code === "tongue")) continue;
    for (const kind of ["money", "phone", "mail", "option"]) { const a = [...got.facts[kind]].sort(), b = [...twin.facts[kind]].sort(); if (!a.length || a.length !== b.length || a.join() === b.join() || kind === "money" && a.map(t => t[0]).join() !== b.map(t => t[0]).join()) continue; const x = a.filter(v => !b.includes(v)), y = b.filter(v => !a.includes(v)); if (x.length && x.length <= 3) problems.push({ code: "differs", what: `${x.join(", ")} / ${y.join(", ")}`, at, to: there }); }
    for (const t of (got.short ?? []).filter(t => twin.short?.includes(t))) problems.push({ code: "same", what: t, at, to: there });
  }
  const missing = problems.filter(p => p.code !== "foreign" || !problems.some(q => q.code === "same" && (q.at === p.at || q.to === p.at) && p.what.startsWith(q.what.slice(0, 40)))).filter(p => p.code !== "gone" || !problems.some(q => q.code === "link" && q.what === p.at)); // já se disse na ligação
  return { count: [...pages.values()].filter(p => !p.found.some(f => f.code === "gone")).length, old, full: started.size >= MOST, problems: missing };
}
