#!/usr/bin/env node
// Corre os testes deste site. Uso: node run.mjs help
import { createHash } from "node:crypto";
import { execSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import "./engine/grammar.js";
import { brief } from "./engine/brief.mjs";
import { ci } from "./engine/ci.mjs";
import { crawl, visit } from "./engine/pages.mjs";
import { prove } from "./engine/prove.mjs";
import { open } from "./engine/serve.mjs";
import { context, runTest } from "./engine/steps.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.dirname(HERE), RESULTS = path.join(HERE, ".results"), START = Date.now(), ON_GITHUB = Boolean(process.env.GITHUB_ACTIONS);
const args = process.argv.slice(2), flag = name => { const i = args.indexOf(`--${name}`); return i < 0 ? null : args.splice(i, 1)[0]; }, option = name => { const i = args.indexOf(`--${name}`); return i < 0 ? null : args.splice(i, 2)[1]; };
let speak = /^pt/i.test(process.env.LC_ALL || process.env.LANG || Intl.DateTimeFormat().resolvedOptions().locale) ? "pt" : "en";
const say = (pt, en) => speak === "pt" ? pt : en, stop = text => { console.log(text); process.exit(1); };

const HELP = () => { const me = `node ${path.relative(process.cwd(), fileURLToPath(import.meta.url)) || "run.mjs"}`; return say(`${me}             só o que mudou desde a última vez, no Chrome
${me} all         tudo, em todos os browsers da lista
${me} "Jogar"     só os testes com esse nome
${me} look        o que há em todas as páginas, para escrever testes (look /sobre: só essa)
${me} prove       estraga o site de propósito, e diz que estragos os testes não notam
${me} check       confirma a lista, sem abrir o site
${me} ci          espera pelo GitHub e diz só o que falhou
${me} short f.log encurta um registo (ou o que vier por |)
--again: também o que não mudou   --browser firefox: só nesse`, `${me}             only what changed since last time, in Chrome
${me} all         everything, in every browser of the list
${me} "Play"      only the tests with that name
${me} look        what every page has, to write tests (look /about: only that one)
${me} prove       breaks the site on purpose, and says what the tests don't notice
${me} check       checks the list, without opening the site
${me} ci          waits for GitHub and says only what failed
${me} short f.log shortens a log (or whatever comes through |)
--again: also what didn't change   --browser firefox: only that one`); };

function load() {
  const file = path.join(HERE, "tests.json"); let list;
  try { list = JSON.parse(readFileSync(file, "utf8").replace(/^\uFEFF/, "")); } catch (e) { stop(`tests.json: ${e.message}`); }
  if (["pt", "en"].includes(list?.speak)) speak = list.speak;
  const wrong = Grammar.problems(list); if (wrong.length) stop(wrong.map(p => Grammar.explain(p, say)).join("\n"));
  return { ...list, ...(list.tests && { tests: list.tests.flatMap(Grammar.expand) }) };
}
/** O Playwright instala-se sozinho na primeira vez, e cada browser só quando faz falta. */
async function playwright() {
  const get = () => import("playwright");
  try { return await get(); } catch { console.log(say("A instalar o Playwright, só desta vez...", "Installing Playwright, just this once...")); try { execSync("npm install --no-audit --no-fund --loglevel=error", { cwd: HERE, stdio: "pipe" }); } catch (e) { stop(brief(String(e.stderr || e.message), 4)); } return get(); }
}
async function launch(kit, name) {
  try { return await kit[name].launch(); } catch (e) {
    if (!/Executable doesn't exist|install/i.test(e.message)) throw e;
    if (name === "chromium" && !ON_GITHUB) { // um Chrome ou Edge que já cá esteja poupa o download
      const at = process.env.PLAYWRIGHT_BROWSERS_PATH, own = at && existsSync(at) ? readdirSync(at).filter(d => /^chromium/.test(d)).flatMap(d => ["chrome-linux/chrome", "chrome-linux64/chrome", "chrome-win/chrome.exe", "chrome-win64/chrome.exe"].map(f => path.join(at, d, f))).filter(f => existsSync(f)) : [];
      for (const how of [...own.map(executablePath => ({ executablePath })), { channel: "chrome" }, { channel: "msedge" }]) try { return await kit.chromium.launch(how); } catch { /* o seguinte */ }
    }
    console.log(say(`A instalar o ${name}, só desta vez...`, `Installing ${name}, just this once...`));
    try { execSync(`npx playwright install ${ON_GITHUB ? "--with-deps " : ""}${name}`, { cwd: HERE, stdio: "pipe" }); } catch (x) { throw new Error(`${name}: ${brief(String(x.stderr || x.message), 3)}`); }
    return kit[name].launch();
  }
}
const PROBLEM = {
  link: p => say(`ligação ${p.text ? `“${p.text}” ` : ""}para ${p.what}, que não existe`, `link ${p.text ? `“${p.text}” ` : ""}to ${p.what}, which doesn't exist`), anchor: p => say(`ligação ${p.text ? `“${p.text}” ` : ""}para ${p.what}: não há esse sítio na página`, `link ${p.text ? `“${p.text}” ` : ""}to ${p.what}: no such place on the page`),
  gone: p => say(`${p.what} não abre (${p.n})`, `${p.what} doesn't open (${p.n})`), error: p => say(`erro: ${p.what}`, `error: ${p.what}`), console: p => say(`erro na consola: ${p.what}`, `console error: ${p.what}`), file: p => say(`falta o ficheiro ${p.what} (${p.n})`, `missing file ${p.what} (${p.n})`),
  picture: p => say(`imagem que não abre: ${p.what}`, `picture that doesn't open: ${p.what}`), wide: p => say(`no telemóvel, ${p.what} sai ${p.n} px para fora`, `on a phone, ${p.what} sticks out ${p.n} px`), contrast: p => say(`mal se lê${p.mode === "dark" ? " no escuro" : ""}: ${p.what} (contraste ${p.n}, o mínimo é 4.5)`, `hard to read${p.mode === "dark" ? " in the dark" : ""}: ${p.what} (contrast ${p.n}, the minimum is 4.5)`),
  left: p => say(`ficou por preencher: “${p.what}”`, `left unfilled: “${p.what}”`), same: p => say(`por traduzir em ${p.to}: “${p.what}”`, `not translated in ${p.to}: “${p.what}”`), title: () => say("a página não tem título", "the page has no title"), lang: () => say("falta a língua em <html lang>", "the language is missing in <html lang>"),
  dead: p => say(`carregar em ${p.what} não faz nada`, `clicking ${p.what} does nothing`), covered: p => say(`não se consegue carregar em ${p.what}: está por baixo de ${p.by}`, `can't click ${p.what}: it is under ${p.by}`), shut: p => say(`carregar em ${p.what} não abre nada que se veja`, `clicking ${p.what} opens nothing that can be seen`), stuck: p => say(`carregar outra vez em ${p.what} não fecha`, `clicking ${p.what} again doesn't close it`), aria: p => say(`${p.what} abre, mas o aria-expanded não muda`, `${p.what} opens, but aria-expanded doesn't change`),
  astray: p => say(`no menu, “${p.text}” vai para ${p.what}, e nas outras páginas para ${p.to}`, `in the menu, “${p.text}” goes to ${p.what}, and on the other pages to ${p.to}`), differs: p => say(`diferente de ${p.to}: ${p.what}`, `different from ${p.to}: ${p.what}`), tongue: p => say(`diz que está em ${p.lang}, mas o texto parece estar em ${p.what}`, `says it is in ${p.lang}, but the text seems to be in ${p.what}`), foreign: p => say(`parece noutra língua que não ${p.lang}: “${p.what}”`, `seems to be in a language other than ${p.lang}: “${p.what}”`),
  alt: p => say(`imagem sem descrição (alt): ${p.what}`, `picture without a description (alt): ${p.what}`), name: p => say(`sem nome para quem não vê: ${p.what}`, `no name for people who can't see: ${p.what}`), label: p => say(`campo sem nome: ${p.what}`, `field without a name: ${p.what}`)
};

/** Vários do mesmo tipo na mesma página contam-se de uma vez. */
function group(problems) {
  const out = new Map();
  for (const p of problems) { const many = ["contrast", "alt", "name", "label", "same", "dead", "covered", "foreign"].includes(p.code), key = many ? [p.code, p.mode, p.at, p.to, p.by].join() : out.size; if (out.has(key)) out.get(key).all.push(p.what); else out.set(key, { ...p, all: [p.what] }); }
  return [...out.values()].map(p => p.all.length > 1 ? { ...p, what: `${p.all.slice(0, 3).join(", ")}${p.all.length > 3 ? ` +${p.all.length - 3}` : ""}`, n: p.n && `${p.n}` } : p);
}

async function main() {
  if (flag("help") || args[0] === "help") return console.log(HELP());
  if (args[0] === "short") return console.log(brief(readFileSync(args[1] ?? 0, "utf8")));
  if (args[0] === "ci") { const r = await ci(ROOT, say); console.log(r.text); process.exitCode = r.ok ? 0 : 1; return; }
  const list = load(), checks = list.check ?? Grammar.CHECKS, options = { language: list.language, motion: list.motion, check: checks };
  if (args[0] === "check") return console.log(`OK ${list.tests?.length ?? 0} ${say("testes", "tests")}`);
  const again = flag("again"), only = option("browser"), full = args[0] === "all"; if (full) args.shift(); const looking = args[0] === "look" ? args[1] ?? "*" : null, proving = args[0] === "prove", words = looking || proving ? "" : args.join(" ").toLowerCase();
  if (only && !Grammar.BROWSERS.includes(only)) stop(`--browser: ${Grammar.BROWSERS.join(", ")}`);
  const tests = (list.tests ?? []).filter(t => t.name.toLowerCase().includes(words)); if (words && !tests.length) stop(`${say("Nenhum teste com", "No test with")} “${words}”. ${say("Há", "There is")}: ${(list.tests ?? []).map(t => t.name).join(", ")}`);
  const kit = await playwright(), site = await open(list.site, ROOT, say), url = site.url, close = site.close;
  if (looking) { // um resumo da página, em vez do HTML todo
    const browser = await launch(kit, only ?? "chromium"), ctx = await context(browser, options), page = await ctx.newPage(); await page.goto(url + looking.replace(/^\//, ""), { waitUntil: "load" }); await page.waitForTimeout(300);
    const maps = [], left = looking === "*" ? ["/", ...(list.pages ?? [])] : [looking], gone = new Set(), common = new Map();
    for (let to; (to = left.shift()) && maps.length < 40;) { to = to.replace(/\/index\.html$/, "/"); if (gone.has(to)) continue; gone.add(to); const r = await page.goto(url + to.replace(/^\//, ""), { waitUntil: "load" }).catch(() => null); if (!r || r.status() >= 400) { if (looking !== "*") stop(`${to}: ${r?.status() ?? ""}`); continue; } await page.waitForTimeout(150);
      const got = await page.evaluate(([see, click, field]) => { const l = __look, cut = t => t.length > 60 ? t.slice(0, 59) + "…" : t, uniq = a => [...new Set(a.filter(Boolean))], line = (n, a) => a.length ? `${n}: ${uniq(a).slice(0, 25).map(cut).join(" | ")}${uniq(a).length > 25 ? " …" : ""}` : null, on = css => [...document.querySelectorAll(css)].filter(l.seen);
      return [`title: ${document.title}`, line(see, on("h1, h2, h3").map(e => l.clean(e.innerText))), line(click, on("a[href], button, summary, [role=button], [role=tab], [role=switch]").map(e => l.names(e)[0])), line(field, on("input:not([type=hidden]), select, textarea").map(e => `${l.names(e)[0] ?? `[name=${e.name}]`}${e.tagName === "SELECT" ? ` (${[...e.options].slice(0, 6).map(o => o.label).join(", ")})` : ""}`)), line("text", on("p, li, td, dd, figcaption").filter(e => !e.closest("nav, header, footer") && !e.querySelector("p, li, input, select, textarea")).map(e => l.clean(e.innerText)).slice(0, 8)), line("id", [...document.querySelectorAll("body [id]")].filter(e => !e.closest("svg")).map(e => `#${e.id}${l.seen(e) ? "" : "?"}${e.matches("input, select, textarea, button, a") || !l.seen(e) ? "" : ` = ${cut(l.value(e)).slice(0, 24)}`}`)), line("class", (c => Object.keys(c).filter(k => c[k] > 1).sort((a, b) => c[b] - c[a]).slice(0, 6).map(k => `.${k} × ${c[k]}`))([...document.querySelectorAll("main [class], body > :not(header, nav, footer) [class]")].flatMap(e => [...e.classList]).reduce((c, k) => ({ ...c, [k]: (c[k] ?? 0) + 1 }), {})))].filter(Boolean); }, ["see", "click", "type"]);
      maps.push([to, got]); if (looking === "*") left.push(...await page.evaluate(home => [...document.querySelectorAll("a[href]")].map(a => a.href.split(/[?#]/)[0]).filter(h => h.startsWith(home) && /(\/|\.html?|\/[^./]*)$/.test(h)).map(h => `/${h.slice(home.length)}`), url)); }
    // o que é igual em quase todas as páginas diz-se uma vez só
    const split = maps.map(([to, lines]) => [to, lines.map(l => { const [k, ...v] = l.split(": "); return [k, v.join(": ").split(" | ")]; })]); if (maps.length > 2) { for (const [, lines] of split) for (const [k, items] of lines) for (const i of items) common.set(`${k} ${i}`, (common.get(`${k} ${i}`) ?? 0) + 1); }
    const usual = (k, i) => maps.length > 2 && common.get(`${k} ${i}`) >= Math.max(3, maps.length * .4), shared = [...common].filter(([, n]) => maps.length > 2 && n >= Math.max(3, maps.length * .4)).map(([t]) => t.replace(" ", ": ")); if (shared.length) console.log(`${say("em quase todas", "on most pages")}: ${shared.join(" | ")}`);
    for (const [to, lines] of split) console.log([`${maps.length > 1 ? to : ""}`, ...lines.map(([k, items]) => [k, items.filter(i => !usual(k, i))]).filter(([, items]) => items.length).map(([k, items]) => `${maps.length > 1 ? "  " : ""}${k}: ${items.join(" | ")}`)].filter(Boolean).join("\n"));
    await browser.close(); return close();
  }
  // ---------- o que mudou ----------
  mkdirSync(RESULTS, { recursive: true }); const book = path.join(RESULTS, "last.json"), sha = data => createHash("sha1").update(data).digest("hex").slice(0, 12), engine = sha(["steps", "look", "pages", "serve"].map(f => readFileSync(path.join(HERE, "engine", `${f}.mjs`))).join("") + JSON.stringify([list.site, options, list.skip, list.base]));
  let last = {}; if (!words) rmSync(path.join(RESULTS, "shots"), { recursive: true, force: true }); try { const saved = JSON.parse(readFileSync(book, "utf8")); if (saved.engine === engine) last = saved.items; } catch { /* a primeira vez */ }
  const asked = new Map(), get = to => { if (!asked.has(to)) asked.set(to, fetch(url + to, { signal: AbortSignal.timeout(20000) }).then(async r => ({ status: r.status, hash: `${r.status} ${sha(Buffer.from(await r.arrayBuffer()))}` }), () => ({ status: 599, hash: "" }))); return asked.get(to); };
  const same = async (key, def) => { const old = last[key]; if (again || !old || old.def !== def) return null; for (const [to, hash] of Object.entries(old.files)) if ((await get(to)).hash !== hash) return null; return old; };
  const keep = async (key, def, urls, data) => { const files = {}; for (const to of urls) files[to] = (await get(to)).hash; last[key] = { def, files, ...(data && { data }) }; };

  if (proving) {
    if (!site.folder) stop(say("prove precisa de um site com pasta (\"folder\" ou \"build\")", "prove needs a site with a folder (\"folder\" or \"build\")")); const browser = await launch(kit, "chromium"), users = new Map(), byName = new Map(tests.map(t => [t.name, t])), short = 1500, first = [];
    const all = [...tests]; await Promise.all(Array.from({ length: Math.max(2, Math.min(8, availableParallelism() * 2)) }, async () => { for (let t; t = all.shift();) { const r = await runTest(browser, t, { url, options, Grammar, folder: HERE, say }); if (!r.ok) first.push(t.name); for (const u of r.urls) users.set(u, [...(users.get(u) ?? []), t.name]); } }));
    if (first.length) stop(say(`Primeiro os testes têm de passar. Falha: ${first.slice(0, 3).join(", ")}`, `The tests have to pass first. Failing: ${first.slice(0, 3).join(", ")}`));
    const r = await prove({ site: list.site ?? { folder: path.relative(ROOT, site.folder) || "." }, root: ROOT, say, folder: site.folder, users, workers: Math.max(2, Math.min(6, availableParallelism() * 2)), attempt: async (to, names, file) => {
      for (const name of names) if (!(await runTest(browser, byName.get(name), { url: to, options, Grammar, folder: HERE, say, patience: short })).ok) return true; // os testes; e, se não derem por isso, o que se vê em qualquer página
      const at = `/${file.replace(/(^|\/)index\.html$/, "$1")}`; if (!/\.html?$/.test(file) || !checks.length) return false; const one = { url: to, list: { skip: [], pages: [] }, checks, options, safe: true }; return (await visit(browser, at, one)).found.some(p => !(list.ignore ?? []).some(i => PROBLEM[p.code]?.(p).includes(i))); } });
    await browser.close(); close(); console.log([...r.missed.slice(0, 12).map(c => `${say("NINGUÉM NOTOU", "NOBODY NOTICED")} ${c.file}: ${c.was}  →  ${c.now}`), ...(r.missed.length > 12 ? [`+${r.missed.length - 12}`] : []), say(`${r.done - r.missed.length} de ${r.done} estragos notados (de ${r.all} possíveis), ${Math.round((Date.now() - START) / 1000)} s`, `${r.done - r.missed.length} of ${r.done} breakages noticed (of ${r.all} possible), ${Math.round((Date.now() - START) / 1000)} s`)].join("\n")); return;
  }
  const browsers = full ? list.browsers ?? Grammar.BROWSERS : [only ?? list.browsers?.[0] ?? "chromium"], workers = Math.max(2, Math.min(8, availableParallelism() * 2)), failed = new Map(), shaky = new Map(), found = new Map(), states = new Set(), met = [], patience = process.env.CI ? 10000 : site.folder ? 3000 : 5000; // no GitHub, os primeiros cliques de um browser podem demorar segundos: esperar mais só custa quando há mesmo um erro
  let ran = 0, old = 0, pages = 0, many = false;
  const seenIn = new Map(), tellAt = (text, at, name) => { if (!found.has(text)) { found.set(text, new Set()); seenIn.set(text, new Set()); } found.get(text).add(at); seenIn.get(text).add(name); };
  for (const name of browsers) {
    let browser; try { browser = await launch(kit, name); } catch (e) { close(); stop(e.message.split("\n").slice(0, 3).join("\n")); }
    const queue = tests.filter(t => !t.browsers || t.browsers.includes(name));
    // numa máquina fria, a primeira página que um browser desenha demora segundos (sobretudo no Safari): isso não conta como falha
    if (queue.length && (process.env.CI || name !== "chromium")) { const ctx = await context(browser, options), page = await ctx.newPage(); await page.goto(url, { timeout: 20000 }).then(() => page.screenshot({ timeout: 20000 })).catch(() => { /* se houver mesmo um problema, os testes dizem qual */ }); await ctx.close(); }
    await Promise.all(Array.from({ length: workers }, async () => { const desk = {}; for (let test; test = queue.shift();) {
      const key = `${name} ${test.name}`, def = JSON.stringify(test.do); if (!words && await same(key, def)) { old++; continue; }
      const shots = path.join(RESULTS, "shots", `${test.name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^\w]+/g, "-").replace(/^-|-$/g, "").toLowerCase().slice(0, 40)}-${name}.jpg`), o = { url, options, Grammar, folder: HERE, say, patience }; ran++;
      let first = await runTest(browser, test, { ...o, shots, states, desk }); if (!first.ok && first.again) first = await runTest(browser, test, { ...o, shots, states }); const tries = [first]; // falhou? repete, para saber se é a sério
      while (!tries.at(-1).ok && tries.length < 3 && failed.size < 4 && !(tries.length === 2 && tries[0].step === tries[1].step && tries[0].why === tries[1].why)) tries.push(await runTest(browser, test, o));
      if (tries[0].ok && tries[0].met.length) { met.push(...tries[0].met.map(f => ({ ...f, after: test.name }))); delete last[key]; continue; }
      if (tries[0].ok) { await keep(key, def, tries[0].urls); continue; }
      delete last[key]; const at = tries[0], text = JSON.stringify([test.name, at.step, at.why]), into = tries.at(-1).ok ? shaky : failed;
      if (into.has(text)) into.get(text).browsers.push(name); else into.set(text, { ...at, test, browsers: [name], tries: tries.length });
    } }));
    if (!words && checks.length) {
      const got = await crawl(browser, { url, list, checks, options, workers, safe: /^http:\/\/(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(url), status: async to => (await get(to)).status, remember: async at => (await same(`${name} page ${at}`, checks.join()))?.data, keep: (at, data) => keep(`${name} page ${at}`, checks.join(), data.urls, data) });
      pages = Math.max(pages, got.count); many ||= got.full;
      for (const p of group(got.problems)) { const text = PROBLEM[p.code](p); if ((list.ignore ?? []).some(i => text.includes(i) || p.at === i)) continue; tellAt(text, p.at, name); }
    }
    for (const p of group(met.splice(0).filter((p, i, all) => ![...found.keys()].some(t => t.includes(p.what)) && all.findIndex(o => o.what === p.what && o.mode === p.mode && o.code === p.code) === i))) { const text = `${PROBLEM[p.code](p)}, ${say(`no fim de “${p.after}”`, `at the end of “${p.after}”`)}`; if ((list.ignore ?? []).some(i => text.includes(i) || p.at === i)) continue; tellAt(text, p.at, name); }
    await browser.close();
  }
  close(); writeFileSync(book, JSON.stringify({ engine, items: last }));
  // ---------- a resposta, curta ----------
  const out = [], inside = b => b.length === browsers.length && b.length > 1 ? "" : browsers.length > 1 || b[0] !== "chromium" ? ` (${b.join(", ")})` : "", rel = f => path.relative(process.cwd(), f) || f;
  const tell = (word, f) => [`${word} ${f.test.name}${inside(f.browsers)}${f.step >= 0 ? `, ${say("passo", "step")} ${f.step + 1}: ${f.test.do[f.step]}` : `, ${say("erro na página", "error on the page")}`}`, `  ${f.why}`, ...f.extra.map(e => `  ${say("erro na página", "error on the page")}: ${e}`), ...(f.shot ? [`  ${say("imagem", "picture")}: ${rel(f.shot)}`] : [])].join("\n");
  const bad = [...failed.values()].map(f => tell(say("FALHOU", "FAILED"), f)), wrong = [...found].map(([text, at]) => `${say("PÁGINA", "PAGE")} ${[...at].slice(0, 3).join(" ")}${at.size > 3 ? ` +${at.size - 3}` : ""}: ${text}${seenIn.get(text).size < browsers.length ? ` (${[...seenIn.get(text)].join(", ")})` : ""}`);
  out.push(...bad.slice(0, 10), ...(bad.length > 10 ? [`+${bad.length - 10}`] : []), ...wrong.slice(0, 30), ...(wrong.length > 30 ? [say(`+${wrong.length - 30} problemas em páginas`, `+${wrong.length - 30} page problems`)] : []), ...[...shaky.values()].map(f => tell(say(`ÀS VEZES FALHA (1 em ${f.tries})`, `FAILS SOMETIMES (1 in ${f.tries})`), f)));
  if (many) out.push(say("Só vi as primeiras 60 páginas", "Only looked at the first 60 pages"));
  const fine = !bad.length && !wrong.length, total = ran + old, time = `${Math.round((Date.now() - START) / 1000)} s`, part = [total && `${total - [...failed.values()].reduce((n, f) => n + f.browsers.length, 0)}/${total} ${say("testes", "tests")}${old ? ` (${old} ${say("sem mudanças", "unchanged")})` : ""}`, pages && `${pages} ${pages === 1 ? say("página", "page") : say("páginas", "pages")}`, browsers.join(" + "), time].filter(Boolean).join(", ");
  out.push(`${fine ? "OK" : say("NÃO ESTÁ BEM", "NOT OK")}: ${part}`); console.log(out.join("\n"));
  if (ON_GITHUB) { for (const text of [...bad, ...wrong].slice(0, 9)) console.log(`::error::${text.replace(/%/g, "%25").replace(/\n/g, "%0A")}`); if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `\`\`\`\n${out.join("\n")}\n\`\`\`\n`); }
  process.exitCode = fine ? 0 : 1;
}
main().then(() => process.exit(), e => stop(e.message));
