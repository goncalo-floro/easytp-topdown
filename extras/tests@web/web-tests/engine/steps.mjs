// Corre um teste: cada passo espera até 5 segundos pelo que precisa, e quando falha diz o que viu.
import { existsSync } from "node:fs";
import path from "node:path";
import { look } from "./look.mjs";

export const WAIT = 5000;
const quote = t => `“${t}”`, sleep = ms => new Promise(r => setTimeout(r, ms));
class Wrong extends Error {}

export async function context(browser, o, patience = WAIT) {
  const it = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: o.language, colorScheme: o.dark ? "dark" : "light", reducedMotion: o.motion ? "no-preference" : "reduce", ignoreHTTPSErrors: true, hasTouch: Boolean(o.touch) });
  await it.addInitScript(look); it.setDefaultTimeout(patience);
  return it;
}
const short = text => text.replace(/\u001b\[[\d;]*m/g, "").split("\n")[0].replace(/^\w*\.?\w+: /, "").slice(0, 160);

export async function runTest(browser, test, { url, options, Grammar, folder, shots, say, patience = WAIT, states, desk }) {
  const urls = new Set(), errors = [], consoles = []; const again = desk?.page && !desk.page.isClosed() ? desk : null; let ctx = again ? desk.ctx : await context(browser, options, patience), page, where, opened = false, at = 0, shape = null, spot = null, touch = false;
  const start = async () => {
    page = again && again.page && ctx === again.ctx ? again.page : await ctx.newPage(); where = page; if (shape) await page.setViewportSize(shape);
    page.on("pageerror", e => errors.push(short(String(e.message ?? e)))); page.on("console", m => { if (m.type() === "error" && !/^Failed to load resource/.test(m.text())) consoles.push(m.text().split("\n")[0].slice(0, 160)); });
    page.on("dialog", d => d.accept().catch(() => {}));
    page.on("response", r => { if (!r.url().startsWith(url)) return; const to = r.url().slice(url.length).split("#")[0]; if (r.status() >= 400 && !/favicon\.ico$/.test(to)) consoles.push(`/${to}: ${r.status()}`); if (r.request().method() === "GET") urls.add(to); });
  };
  const go = async to => { opened = true; where = page; const full = /^https?:/.test(to) ? to : url + to.replace(/^\//, ""), r = await page.goto(full, { waitUntil: "load", timeout: 30000 }); if (r && r.status() >= 400) throw new Wrong(`${to}: ${r.status()}`); };
  /** Repete até dar, enquanto houver tempo. work devolve undefined enquanto não der. */
  const until = async (work, wrong) => {
    const end = Date.now() + patience; let last;
    for (let pause = 30; ; pause = Math.min(250, pause * 1.6)) {
      try { const got = await work(); if (got !== undefined) return got; last = null; } catch (e) { if (e instanceof Wrong) throw e; if (page.isClosed()) throw e; last = e; }
      if (Date.now() > end) throw new Wrong(last && !/context was destroyed|navigat|detached/i.test(last.message) ? short(last.message) : await wrong());
      await sleep(pause);
    }
  };
  const find = (t, kind) => where.evaluate(([w, k]) => { const f = __look.find(w, k); return { shown: f.shown.length, hidden: f.hidden.length }; }, [t, kind]);
  const missing = async (t, kind) => {
    const n = await find(t, kind), name = t.css ?? quote(t.text), inside = t.scope ? ` ${say("em", "in")} ${t.scope}` : "";
    if (n.shown && n.shown < t.nth) return say(`só há ${n.shown} de ${name}${inside}`, `there are only ${n.shown} of ${name}${inside}`);
    if (n.hidden) return say(`${name}${inside} existe, mas não se vê`, `${name}${inside} exists, but can't be seen`);
    const near = await where.evaluate(([w, k]) => __look.near(w, k), [t, kind]);
    return `${say("não encontro", "can't find")} ${name}${inside}. ` + (near.list.length ? `${near.close ? say("Parecido", "Similar") : say("Há", "There is")}: ${near.list.map(x => t.css ? x : quote(x)).join(", ")}` : say("A página está vazia", "The page is empty"));
  };
  const handle = (t, kind, hidden = false) => until(async () => { const h = await where.evaluateHandle(([w, k, also]) => { const f = __look.find(w, k); return (also ? [...f.shown, ...f.hidden] : f.shown)[w.nth - 1] ?? null; }, [t, kind, hidden]), e = h.asElement(); if (e) { spot = e; return e; } }, () => missing(t, kind));
  const act = async (t, kind, work) => { let e; const end = Date.now() + WAIT; for (;;) { e = await handle(t, kind); try { return await work(e); } catch (x) { if (/detached|not attached/i.test(x.message) && Date.now() < end) continue; const over = /(<[^>]+>)[^\n]*intercepts pointer events/.exec(x.message); throw new Wrong(over ? say(`${t.css ?? quote(t.text)} está tapado por ${over[1]}`, `${t.css ?? quote(t.text)} is covered by ${over[1]}`) : short(x.message)); } } };
  const middle = async e => { await e.scrollIntoViewIfNeeded(); const b = await e.boundingBox(); if (!b) throw new Wrong(say("não se vê", "can't be seen")); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const size = async s => { shape = s; await page.setViewportSize(s); };
  const DO = {
    open: s => go(s.value), reload: () => page.reload(), back: () => page.goBack(),
    click: s => act(s.target, "click", e => touch ? e.tap() : e.click()), double: s => act(s.target, "click", e => e.dblclick()), hover: s => act(s.target, "click", e => e.hover()),
    type: s => act(s.target, "field", async e => { // por trás de uma janela, o campo não aceita nada e não se queixa: tenta-se até aceitar
      await until(async () => { await e.fill(s.value); return await e.evaluate(n => n.getRootNode().activeElement === n || n.type === "range" || n.type === "color") || undefined; }, async () => say(`${s.target.css ?? quote(s.target.text)} não aceita texto agora`, `${s.target.css ?? quote(s.target.text)} doesn't take text now`));
    }),
    choose: s => act(s.target, "field", async e => { if (await e.evaluate(n => n.tagName === "SELECT")) { const can = await e.evaluate(n => [...n.options].map(o => o.label.trim())); if (!can.includes(s.value)) throw new Wrong(say(`não há ${quote(s.value)}. Há: `, `there is no ${quote(s.value)}. There is: `) + can.slice(0, 12).map(quote).join(", ")); await e.selectOption({ label: s.value }); } else { await e.click(); await DO.click({ target: Grammar.target(`"${s.value}"`) }); } }),
    check: s => tick(s, true), uncheck: s => tick(s, false),
    press: s => page.keyboard.press(s.value, { delay: 50 }).catch(e => { throw new Wrong(short(e.message)); }), // um toque instantâneo escapa a um jogo, que só olha uma vez por imagem
    async hold(s) { const down = []; try { for (const k of s.keys) { await page.keyboard.down(k); down.push(k); } await sleep(s.seconds * 1000); } catch (e) { throw new Wrong(short(e.message)); } finally { for (const k of down) await page.keyboard.up(k).catch(() => {}); } await sleep(40); },
    async drag(s) { const [x, y] = await middle(await handle(s.target, "click")); await page.mouse.move(x, y); await page.mouse.down(); const [u, v] = s.by ? [x + s.by[0], y + s.by[1]] : await middle(await handle(s.to, "click")); await page.mouse.move((x + u) / 2, (y + v) / 2, { steps: 4 }); await page.mouse.move(u, v, { steps: 6 }); await page.mouse.up(); },
    async upload(s) { // um campo de ficheiro, ou um botão que abre a janela de escolher
      const file = path.resolve(folder, s.value); if (!existsSync(file)) throw new Wrong(say(`não há o ficheiro ${s.value} ao lado do tests.json`, `there is no file ${s.value} next to tests.json`));
      const field = await where.evaluateHandle(w => { const f = __look.find(w, "field"); return [...f.shown, ...f.hidden].filter(e => e.type === "file")[w.nth - 1] ?? null; }, s.target);
      if (field.asElement()) return field.asElement().setInputFiles(file).catch(e => { throw new Wrong(short(e.message)); });
      const asked = page.waitForEvent("filechooser", { timeout: WAIT }).catch(() => null); await DO.click(s); const chooser = await asked; if (!chooser) throw new Wrong(say(`${s.target.css ?? quote(s.target.text)} não abriu a janela de escolher um ficheiro`, `${s.target.css ?? quote(s.target.text)} didn't open the file window`)); await chooser.setFiles(file);
    },
    async see(s) {
      if (s.value === undefined) { await handle(s.target, "see"); return; }
      let now; const kind = s.target.css ? "see" : "field";
      await until(async () => { const e = await where.evaluateHandle(([w, k]) => __look.find(w, k).shown[w.nth - 1] ?? null, [s.target, kind]); if (!e.asElement()) { now = undefined; return; } spot = e.asElement(); now = await spot.evaluate(n => __look.value(n)); return now === s.value ? true : undefined; },
        async () => now === undefined ? missing(s.target, kind) : `${s.target.css ?? quote(s.target.text)} ${say("é", "is")} ${quote(now.slice(0, 120))}`);
    },
    gone: s => until(async () => (await find(s.target, "see")).shown ? undefined : true, async () => say(`${s.target.css ?? quote(s.target.text)} ainda se vê`, `${s.target.css ?? quote(s.target.text)} is still there`)),
    async count(s) { let n; await until(async () => { n = (await find(s.target, "see")).shown; return n === +s.value ? true : undefined; }, async () => say(`há ${n}`, `there are ${n}`)); },
    async list(s) { const want = s.value.split("|").map(t => t.replace(/\s+/g, " ").trim()).filter(Boolean); let now = []; await until(async () => { now = await where.evaluate(w => __look.find(w, "see").shown.map(e => __look.value(e)), s.target); return now.length === want.length && now.every((t, i) => t === want[i]) ? true : undefined; }, async () => `${say("mostra", "it shows")} ${now.length ? now.slice(0, 8).map(t => t.slice(0, 40)).join(" | ") + (now.length > 8 ? ` +${now.length - 8}` : "") : say("nada", "nothing")}`); },
    on: s => usable(s, true), off: s => usable(s, false),
    async title(s) { await until(async () => (await page.title()).toLowerCase().includes(s.value.toLowerCase()) || undefined, async () => `${say("o título é", "the title is")} ${quote(await page.title())}`); },
    async address(s) { const now = () => { const u = new URL(page.url()), full = page.url().startsWith(url) ? `/${page.url().slice(url.length)}` : page.url(); const plain = t => t.replace(/\/index\.html(?=$|[?#])/, "/"); return plain(/[?#]/.test(s.value) ? full : full.replace(/[?#].*$/, "") || u.pathname); }, wanted = s.value.replace(/\/index\.html(?=$|[?#])/, "/"); await until(async () => now() === wanted || undefined, async () => `${say("está em", "it is at")} ${now()}`); },
    async phone() { const s = { width: 390, height: 844 }; if (opened || touch) return size(s); shape = s; touch = true; await ctx.close(); ctx = await context(browser, { ...options, touch }, patience); await start(); }, // no início é um telemóvel a sério: os cliques são toques
    computer: () => size({ width: 1280, height: 800 }),
    dark: () => page.emulateMedia({ colorScheme: "dark" }), light: () => page.emulateMedia({ colorScheme: "light" }),
    async language(s) { const now = page.url(); await ctx.close(); ctx = await context(browser, { ...options, touch, language: s.value }); await start(); if (opened) await go(now); },
    async frame(s) { if (!s.target) { where = page; return; } where = await until(async () => { const h = await where.evaluateHandle(w => (w.css ? __look.find(w, "see").shown : [...document.querySelectorAll("iframe")].filter(f => [f.title, f.name].includes(w.text)))[w.nth - 1] ?? null, s.target); return await h.asElement()?.contentFrame() ?? undefined; }, () => missing(s.target, "see")); },
    wait: s => sleep(Math.min(30000, +s.value)),
    async js(s) { let got; await until(async () => { got = await where.evaluate(`(async () => (${s.value}))()`); return got ? true : undefined; }, async () => `${say("deu", "it gave")} ${String(JSON.stringify(got)).slice(0, 120)}`); }
  };
  async function tick(s, on) { const e = await handle(s.target, "field", true); if (await e.evaluate(n => n.checked ?? n.getAttribute("aria-checked") === "true") === on) return; const l = await e.evaluateHandle(n => __look.seen(n) ? n : n.labels?.[0] ?? n); await l.asElement().click().catch(x => { throw new Wrong(short(x.message)); }); }
  async function usable(s, wanted) { await until(async () => { const h = await where.evaluateHandle(w => __look.find(w, "click").shown.concat(__look.find(w, "field").shown)[w.nth - 1] ?? null, s.target), e = h.asElement(); if (!e) return; spot = e; return await e.evaluate(n => !(n.matches(":disabled") || n.getAttribute("aria-disabled") === "true")) === wanted || undefined; }, async () => spot ? say(`${s.target.css ?? quote(s.target.text)} ${wanted ? "está desligado" : "dá para usar"}`, `${s.target.css ?? quote(s.target.text)} ${wanted ? "is disabled" : "can be used"}`) : missing(s.target, "click")); }
  let why = ""; const met = [];
  try {
    await start();
    for (const [i, raw] of test.do.entries()) { const s = Grammar.parse(raw); at = i; spot = null; if (!opened && !["open", "phone", "computer", "dark", "light", "language"].includes(s.verb)) await go("/"); await DO[s.verb](s); }
    at = -1; if (options.check.includes("errors") && errors.length) why = errors[0];
    if (!why && states && !page.isClosed() && page.url().startsWith(url)) { // onde o teste acabou também tem de se ler e de caber: é onde aparecem erros e respostas que mais ninguém vê
      const mark = await page.evaluate(() => `${location.pathname} ${[...document.querySelectorAll("body *")].filter(e => __look.seen(e)).map(e => e.tagName + e.className + e.id).join()}`).catch(() => ""); if (mark && !states.has(mark)) { states.add(mark); const at = `/${page.url().slice(url.length).split(/[?#]/)[0]}`, put = l => l.forEach(f => met.push({ ...f, at }));
        if (options.check.includes("contrast")) for (const mode of ["light", "dark"]) { await page.emulateMedia({ colorScheme: mode }); await sleep(40); put((await page.evaluate(() => __look.contrast())).map(f => ({ ...f, mode }))); }
        if (options.check.includes("phone")) { await page.setViewportSize({ width: 390, height: 844 }); await sleep(60); if ((await page.evaluate(() => __look.wide())).length) await sleep(500); put(await page.evaluate(() => __look.wide())); /* se sai, espera-se que a página se arrume */ } } }
  } catch (e) { why = e instanceof Wrong ? e.message : short(e.message); }
  const out = { ok: !why, step: at, why, extra: why && at >= 0 ? [...new Set([...errors, ...consoles])].slice(0, 2) : [], urls: [...urls], met };
  if (why && shots) try { // só o bocado à volta do que falhou
    const b = spot && await spot.boundingBox().catch(() => null), view = page.viewportSize(), w = Math.min(640, view.width), h = Math.min(420, view.height), clip = b && b.y < view.height && b.y + b.height > 0 ? { x: Math.max(0, Math.min(view.width - w, b.x + b.width / 2 - w / 2)), y: Math.max(0, Math.min(view.height - h, b.y + b.height / 2 - h / 2)), width: w, height: h } : undefined;
    await page.screenshot({ path: shots, type: "jpeg", quality: 60, clip, timeout: 4000 }); out.shot = shots;
  } catch { /* sem imagem */ }
  out.again = Boolean(again);
  // Abrir uma janela nova custa mais do que o teste. Se correu bem, limpa-se tudo o que o site guardou e usa-se a mesma no seguinte
  if (desk) { desk.page = null; if (!why && !test.do.some(s => /^(language|frame|phone)\b/.test(s)) && ctx.pages().length === 1) try {
    page.removeAllListeners(); await page.evaluate(async () => { localStorage.clear(); sessionStorage.clear(); for (const d of await indexedDB.databases?.() ?? []) indexedDB.deleteDatabase(d.name); for (const k of await globalThis.caches?.keys() ?? []) await caches.delete(k); for (const r of await navigator.serviceWorker?.getRegistrations() ?? []) await r.unregister(); }); await ctx.clearCookies(); await page.goto("about:blank"); await page.emulateMedia({ colorScheme: "light", reducedMotion: options.motion ? "no-preference" : "reduce" }); await page.setViewportSize({ width: 1280, height: 800 }); Object.assign(desk, { ctx, page }); return out;
  } catch { /* fecha-se, e o seguinte abre outra */ } }
  await ctx.close().catch(() => {});
  return out;
}
