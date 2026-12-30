// O que corre dentro da página: encontrar coisas pelo nome que se vê, e dizer o que está mal.
export function look() {
  if (globalThis.__look) return;
  // Quem ouve cliques, para saber que botões não fazem nada
  const ears = new WeakSet(), turns = new WeakSet(), add = EventTarget.prototype.addEventListener; EventTarget.prototype.addEventListener = function (type, ...more) { if (/^(click|pointer(down|up)|mouse(down|up)|touch(start|end)|submit|command|hashchange)$/.test(type)) (type === "hashchange" ? turns : ears).add(this ?? globalThis); return add.call(this ?? globalThis, type, ...more); };
  const clean = t => (t ?? "").replace(/[\s\u00a0]+/g, " ").trim(), low = t => clean(t).toLowerCase();
  const seen = e => { if (!e.isConnected) return false; const r = e.getBoundingClientRect(); return (r.width > 0 && r.height > 0 || getComputedStyle(e).display === "contents") && (e.checkVisibility ? e.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true }) : getComputedStyle(e).visibility !== "hidden"); };
  const all = (css, root = document) => { const out = [...root.querySelectorAll(css)]; for (const e of root.querySelectorAll("*")) if (e.shadowRoot) out.push(...all(css, e.shadowRoot)); return out; };
  const byId = (ids, e) => clean(ids.split(/\s+/).map(id => e.getRootNode().getElementById?.(id)?.textContent ?? "").join(" "));
  const words = e => clean(e.innerText ?? e.textContent) || clean([...e.querySelectorAll("img[alt], svg title, [aria-label]")].map(x => x.alt || x.getAttribute("aria-label") || x.textContent).join(" "));
  const labels = e => clean([...(e.labels ?? [])].map(l => { const copy = l.cloneNode(true); copy.querySelectorAll("input, select, textarea, option").forEach(x => x.remove()); return copy.textContent; }).join(" "));
  const FIELD = "input:not([type=hidden]):not([type=submit]):not([type=button]):not([type=reset]):not([type=image]), select, textarea, [contenteditable]:not([contenteditable=false]), [role=textbox], [role=combobox], [role=slider]";
  const CLICK = "a[href], button, summary, input[type=submit], input[type=button], input[type=reset], input[type=image], input[type=checkbox], input[type=radio], label, [role=button], [role=link], [role=tab], [role=menuitem], [role=option], [role=switch], [role=checkbox], [role=radio], [onclick]";
  /** Os nomes que uma pessoa daria a isto. */
  const names = e => {
    const list = [e.getAttribute("aria-labelledby") ? byId(e.getAttribute("aria-labelledby"), e) : "", e.getAttribute("aria-label")];
    if (e.matches(FIELD)) list.push(labels(e), e.placeholder, e.getAttribute("title"), e.name);
    else list.push(e.matches("input") ? e.value || e.alt : words(e), e.getAttribute("title"));
    return [...new Set(list.map(clean).filter(Boolean))];
  };
  const letter = c => c !== undefined && /[\p{L}\p{N}]/u.test(c);
  /** Se o texto está lá como palavra inteira: "Nível 1" não é "Nível 10". */
  const holds = (whole, part) => { for (let i = whole.indexOf(part); i >= 0; i = whole.indexOf(part, i + 1)) if (!(letter(part[0]) && letter(whole[i - 1])) && !(letter(part.at(-1)) && letter(whole[i + part.length]))) return true; return false; };
  const alike = (a, b) => { const pairs = t => { const s = new Map(); for (let i = 0; i < t.length - 1; i++) { const p = t.slice(i, i + 2); s.set(p, (s.get(p) ?? 0) + 1); } return s; }, x = pairs(low(a)), y = pairs(low(b)); let same = 0, total = 0; for (const [p, n] of x) { same += Math.min(n, y.get(p) ?? 0); total += n; } for (const n of y.values()) total += n; return total ? 2 * same / total : 0; };
  const roots = scope => scope ? all(scope) : [document];
  const texts = root => { // os elementos mais pequenos que têm texto próprio
    const out = [];
    for (const e of all("*", root)) if (!/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|HEAD|TITLE)$/.test(e.tagName) && [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim())) out.push(e);
    return out;
  };
  /** Procura { text, css, exact, scope }. kind: see, click ou field. Devolve { shown, hidden }. */
  function find(what, kind) {
    const pool = [], push = e => { if (!pool.includes(e)) pool.push(e); };
    for (const root of roots(what.scope)) {
      if (what.css) all(what.css, root).forEach(push);
      else {
        const wanted = low(what.text), rank = [[], [], []];
        if (kind !== "see") for (const e of all(kind === "field" ? FIELD : CLICK, root)) { const mine = names(e).map(low); if (mine.includes(wanted)) rank[0].push(e); else if (!what.exact && mine.some(n => holds(n, wanted))) rank[1].push(e); }
        const best = l => l.filter(seen).length ? l : [];
        let use = best(rank[0]).length ? rank[0] : best(rank[1]).length ? rank[1] : [];
        if (!use.length && kind !== "field") {
          for (const e of all("*", root)) { if (/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|HEAD|TITLE|HTML|OPTION)$/.test(e.tagName)) continue; const t = low(e.matches("input:not([type=password], [type=hidden], [type=checkbox], [type=radio]), textarea") ? e.value : e.matches("select") ? e.selectedOptions[0]?.textContent : e.innerText ?? ""); if (t && (what.exact ? t === wanted : holds(t, wanted))) rank[2].push(e); }
          const got = new Set(rank[2]); use = rank[2].filter(e => ![...e.children].some(c => got.has(c))); // só o mais de dentro
        }
        (use.length ? use : [...rank[0], ...rank[1]]).forEach(push);
      }
    }
    return { shown: pool.filter(seen), hidden: pool.filter(e => !seen(e)) };
  }
  /** O que há na página mais parecido com o que se procurava. */
  function near(what, kind) {
    const list = new Set();
    for (const root of roots(what.scope).length ? roots(what.scope) : [document]) {
      if (what.css) { for (const e of all("[id], [class]", root)) if (seen(e)) { if (e.id) list.add(`#${e.id}`); for (const c of e.classList) list.add(`.${c}`); } }
      else for (const e of kind === "see" ? texts(root) : all(kind === "field" ? FIELD : CLICK, root)) if (seen(e)) for (const t of kind === "see" ? [clean(e.innerText ?? e.textContent)] : names(e).slice(0, 1)) if (t) list.add(t.length > 70 ? t.slice(0, 69) + "…" : t);
    }
    const scored = [...list].map(t => [alike(t, what.text), t]).sort((a, b) => b[0] - a[0]), close = scored.filter(s => s[0] > .3).slice(0, 3);
    return { close: close.length > 0, list: (close.length ? close : [...list].slice(0, 6).map(t => [0, t])).map(s => s[1]) };
  }
  const value = e => e.matches("input[type=checkbox], input[type=radio]") ? String(e.checked) : e.matches("select") ? clean(e.selectedOptions[0]?.textContent) : e.matches("input, textarea") ? e.value : clean(e.innerText ?? e.textContent);
  const tag = e => { const t = e.tagName.toLowerCase(), c = [...e.classList].slice(0, 2).map(x => `.${x}`).join(""), w = clean(e.innerText ?? "").slice(0, 32); return `${e.id ? `#${e.id}` : t + c}${w ? ` “${w}”` : ""}`; };

  // ---------- o que se vê em qualquer página ----------
  const canvas = document.createElement("canvas").getContext("2d", { willReadFrequently: true }), known = new Map(); canvas.canvas.width = canvas.canvas.height = 1;
  const rgba = c => { if (!known.has(c)) { canvas.clearRect(0, 0, 1, 1); canvas.fillStyle = "#000"; canvas.fillStyle = c; canvas.fillRect(0, 0, 1, 1); const d = canvas.getImageData(0, 0, 1, 1).data; known.set(c, [d[0], d[1], d[2], d[3] / 255]); } return known.get(c); };
  const over = (a, b) => { const k = a[3] + b[3] * (1 - a[3]); return k ? [0, 1, 2].map(i => (a[i] * a[3] + b[i] * b[3] * (1 - a[3])) / k).concat(k) : [0, 0, 0, 0]; };
  const light = c => { const [r, g, b] = c.map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
  /** Textos que mal se leem. Só conta quando se sabe de certeza a cor que está por trás. */
  function contrast() {
    const out = [], paper = matchMedia("(prefers-color-scheme: dark)").matches && /dark/.test(getComputedStyle(document.documentElement).colorScheme) ? [18, 18, 18, 1] : [255, 255, 255, 1];
    const busy = all("img, video, canvas, iframe, svg").filter(seen).map(e => [e, e.getBoundingClientRect()]).filter(([, r]) => r.width > 60 && r.height > 40);
    for (const e of texts(document)) {
      if (/^[\s.·•|_-]*$/.test(e.innerText ?? e.textContent)) continue; // pontinhos e traços são enfeite
      if (!seen(e) || e.closest("[aria-hidden=true], :disabled, svg, option")) continue;
      const s = getComputedStyle(e), r = e.getBoundingClientRect(); let back = [0, 0, 0, 0], sure = s.backgroundClip !== "text" && s.webkitTextFillColor === s.color;
      for (let p = e; p && sure; p = p.parentElement ?? p.getRootNode().host) { const c = getComputedStyle(p); if (c.backgroundImage !== "none" || +c.opacity < 1 || c.mixBlendMode !== "normal" || c.filter !== "none") sure = false; back = over(back, rgba(c.backgroundColor)); if (back[3] > .99) break; if (/absolute|fixed|sticky/.test(c.position) || ["::before", "::after"].some(x => getComputedStyle(p, x).position === "absolute" && getComputedStyle(p, x).content !== "none")) sure = false; }
      if (!sure || busy.some(([b, q]) => !b.contains(e) && !e.contains(b) && q.left < r.right && q.right > r.left && q.top < r.bottom && q.bottom > r.top)) continue;
      const under = over(back, paper), ink = over(rgba(s.color), under), a = light(ink), b = light(under), n = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
      const size = parseFloat(s.fontSize), least = size >= 24 || size >= 18.6 && +s.fontWeight >= 700 ? 3 : 4.5;
      if (n < least - .05) out.push({ code: "contrast", what: tag(e), n: n.toFixed(1) });
    }
    return out;
  }
  /** O que sai para fora do ecrã num telemóvel. */
  function wide() {
    const room = document.documentElement.clientWidth, full = document.scrollingElement.scrollWidth, slides = e => { for (let p = e; p && p !== document.body && p !== document.documentElement; p = p.parentElement) if (/auto|scroll|hidden|clip/.test(getComputedStyle(p).overflowX)) return p !== e || true; return false; };
    if (full <= room + 1) return [];
    const guilty = all("body *").filter(e => seen(e) && e.getBoundingClientRect().right > room + 1 && !slides(e)).sort((a, b) => b.getBoundingClientRect().right - a.getBoundingClientRect().right);
    const one = guilty.find(e => !guilty.some(o => o !== e && e.contains(o))) ?? guilty[0];
    return [{ code: "wide", what: one ? tag(one) : "body", n: full - room }];
  }
  // ---------- botões, menus e o que está tapado ----------
  const own = e => typeof e.getAttribute === "function" && e.getAttribute("onclick") !== null || typeof e.onclick === "function" || typeof e.onpointerdown === "function" || typeof e.onmousedown === "function" || ears.has(e);
  /** Botões que se veem e a que ninguém liga: nem eles, nem nada à volta, ouvem cliques. */
  function dead() {
    if ([document, globalThis].some(own)) return [];
    return all("button, [role=button]").filter(e => { if (!seen(e) || e.disabled || e.getAttribute("aria-disabled") === "true" || e.form && e.type !== "button" || ["popovertarget", "commandfor", "data-href"].some(a => e.hasAttribute(a)) || e.closest("a[href], summary, label")) return false; for (let p = e; p; p = p.parentElement ?? p.getRootNode().host) if (own(p)) return false; return true; }).map(e => ({ code: "dead", what: tag(e) }));
  }
  /** Botões e ligações em que não se consegue carregar, por haver outra coisa por cima. */
  function covered(inside = document) {
    if (all("dialog[open], [role=dialog], [role=alertdialog]").some(seen)) return [];
    const out = [];
    for (const e of all("a[href], button, input, select, textarea, summary", inside)) {
      if (!seen(e) || out.length > 20) continue; let r = e.getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight) { e.scrollIntoView({ block: "center", behavior: "instant" }); r = e.getBoundingClientRect(); }
      const x = r.left + r.width / 2, y = r.top + r.height / 2; if (x < 0 || y < 0 || x > innerWidth || y > innerHeight || r.width < 4 || r.height < 4) continue;
      const top = document.elementFromPoint(x, y); if (!top || top === e || e.contains(top) || top.contains(e) || e.getRootNode() !== document || [...(e.labels ?? [])].some(l => l.contains(top)) || /inline/.test(getComputedStyle(e).display) && e.getClientRects().length > 1) continue;
      let sheet = top; while (sheet.parentElement && !sheet.parentElement.contains(e)) sheet = sheet.parentElement; if (all(CLICK, sheet).some(seen)) continue; // um menu ou uma janela por cima, com os seus próprios botões, é de propósito
      out.push({ code: "covered", what: tag(e), by: tag(top) });
    }
    scrollTo(0, 0); return out;
  }
  /** O que abre e fecha: botões com aria-expanded e <details>. */
  const folds = () => all("button[aria-expanded], [role=button][aria-expanded], details > summary").filter(e => seen(e) && !e.disabled && !(e.form && e.type === "submit"));
  /** Tudo o que se vê e se consegue alcançar no ecrã, para comparar antes e depois de carregar. */
  const shown = () => new Set(all("body *").filter(e => { if (!seen(e)) return false; const r = e.getBoundingClientRect(); return r.right > 0 && r.left < innerWidth; }));
  let before = null, opener = null;
  const fold = {
    list: () => folds().length, name: i => folds()[i] ? tag(folds()[i]) : null, element: i => folds()[i],
    keep(i) { opener = folds()[i]; before = shown(); return { on: opener.tagName === "SUMMARY" ? opener.parentElement.open : opener.getAttribute("aria-expanded") === "true" }; },
    now() { const s = shown(), more = [...s].filter(e => !before.has(e)), less = [...before].filter(e => !s.has(e)); return { more: more.length, less: less.length, on: opener.tagName === "SUMMARY" ? opener.parentElement.open : opener.getAttribute("aria-expanded") === "true", ready: opener.isConnected && seen(opener), modal: all("dialog[open], [aria-modal=true]").some(seen) }; },
    /** O que apareceu lê-se bem, cabe e dá para carregar? */
    check() { const more = [...shown()].filter(e => !before.has(e)), mine = new Set(more), names = new Set(more.map(tag)), r = more.map(e => [e, e.getBoundingClientRect()]).filter(([e, r]) => r.right > innerWidth + 4 && !more.some(o => o !== e && o.contains(e))).slice(0, 1);
      return [...contrast().filter(p => names.has(p.what)), ...r.map(([e, r]) => ({ code: "wide", what: tag(e), n: Math.round(r.right - innerWidth) })), ...covered().filter(p => more.some(e => tag(e) === p.what && mine.has(e)))]; }
  };
  const WORDS = { pt: "o os um uma do da dos das em no na nos nas ao aos à às são que com para por não mais como seu sua teu tua este esta até muito também quando onde", en: "the of and to in is are with for you your our from this that how when where more we it be not at by", es: "el los las una del en con para por más como su sus este esta hasta muy también cuando donde y es son", fr: "le les un une des du et est sont avec pour vous votre nos plus dans sur ce cette très aussi quand où au aux", de: "der die das und ist sind mit für sie ihr ihre von zu im auf ein eine nicht mehr wie wenn wo auch" }, SETS = Object.fromEntries(Object.entries(WORDS).map(([k, v]) => [k, new Set(v.split(" "))]));
  /** Em que língua parece estar um texto, se der para ter a certeza de que não é na que devia. */
  function foreign(text, lang, least) {
    if (!SETS[lang]) return null; const big = text.match(/\p{L}{4,}/gu) ?? []; if (least < 5 && big.filter(w => /^\p{Lu}/u.test(w)).length * 2 > big.length) return null; // moradas e nomes não se traduzem
    const list = text.toLowerCase().match(/\p{L}+/gu) ?? [], hits = l => list.filter(w => SETS[l].has(w)).length, mine = hits(lang);
    const [best, n] = Object.keys(SETS).filter(l => l !== lang).map(l => [l, list.filter(w => SETS[l].has(w) && !SETS[lang].has(w)).length]).sort((a, b) => b[1] - a[1])[0];
    return n >= least && mine * 3 < n ? best : null;
  }

  function read(checks) {
    const out = [], add = (code, what, more = {}) => out.push({ code, what, ...more }), on = c => checks.includes(c);
    if (on("pictures")) for (const i of all("img")) if (i.complete && i.currentSrc && !i.naturalWidth) add("picture", i.getAttribute("src"));
    if (on("names")) {
      if (!clean(document.title)) add("title", ""); if (!document.documentElement.lang) add("lang", "");
      for (const i of all("img:not([alt])")) if (seen(i) && !i.closest("[aria-hidden=true]") && !/^(none|presentation)$/.test(i.getAttribute("role"))) add("alt", i.getAttribute("src")?.slice(0, 80) ?? "img");
      for (const e of all("a[href], button, [role=button]")) if (seen(e) && !names(e).length) add("name", tag(e));
      for (const e of all(FIELD)) if (seen(e) && !names(e).some(n => n !== e.name)) add("label", e.name ? `[name=${e.name}]` : tag(e));
    }
    const lines = texts(document).filter(e => seen(e) && !e.closest("code, pre, kbd, samp, textarea, [translate=no]")).map(e => clean(e.innerText));
    if (on("words")) for (const t of new Set(lines)) { const m = /\{\{.*?\}\}|\[object Object\]|lorem ipsum/i.exec(t) ?? /(?:^|[\s:(])(undefined|NaN)(?=$|[\s.,;:!?)%€$])/.exec(t); if (m) add("left", t.slice(Math.max(0, m.index - 20), m.index + 50)); }
    const lang = document.documentElement.lang.toLowerCase().split("-")[0], whole = texts(document).filter(e => seen(e) && !e.closest("select, code, pre") && !e.querySelector("select")).map(e => clean(e.innerText)).join(" ");
    if (on("words") && lang) { const other = foreign(whole, lang, 8); if (other) add("tongue", other, { lang }); else for (const e of texts(document)) { const t = clean(e.innerText); if (seen(e) && (t.split(" ").length > 6 || t.split(" ").length > 4 && /[.!?]$/.test(t)) && !e.querySelector("select") && !e.closest("select, code, pre, blockquote, q, cite, [translate=no]") && (e.closest("[lang]")?.lang ?? "").toLowerCase().split("-")[0] === lang) { const o = foreign(t, lang, 2); if (o) add("foreign", t.slice(0, 80), { lang }); } } }
    if (on("buttons")) { out.push(...covered()); }
    const body = document.body.cloneNode(true); body.querySelectorAll("script, style, noscript, template").forEach(e => e.remove()); const pieces = [...body.querySelectorAll("*")].filter(e => !e.children.length).map(e => clean(e.textContent));
    const facts = { money: pieces.flatMap(t => t.match(/(?:[€$£]\s?\d[\d.,]*|\d[\d.,]*\s?(?:€|£|\$|EUR|USD))/g) ?? []).map(t => (/[€$£]|EUR|USD/.exec(t)[0]) + t.replace(/[^\d.,]/g, "").replace(/[.,]$/, "").replace(",", ".")), phone: pieces.flatMap(t => t.match(/\+?\d[\d\s]{7,}\d/g) ?? []).map(t => t.replace(/\s/g, "")), mail: pieces.flatMap(t => t.match(/[\w.+-]+@[\w-]+\.[\w.]+\w/g) ?? []), option: all("select").flatMap(s => [...s.options].map(o => o.getAttribute("value") ?? "")).filter(v => /^-?[\d.]+$/.test(v)) };
    const brand = [document.querySelector("meta[property='og:site_name']")?.content ?? "", ...all("header a").filter(a => !a.closest("nav")).map(a => clean(a.innerText) || clean(a.querySelector("img")?.alt ?? ""))]; // o nome do site não se traduz
    const short = [...all("h1, button, label, th"), ...all("[placeholder]")].filter(seen).map(e => e.placeholder && !e.matches("label, button") ? e.placeholder : e.matches("label") ? labelOnly(e) : clean(e.innerText)).filter(t => /^\S+\s+\p{Ll}/u.test(t) && t.length < 60 && !brand.includes(t));
    const links = all("a[href], area[href]").map(a => ({ url: a.href, text: clean(names(a)[0] ?? clean(a.textContent)).slice(0, 40), ...(a.closest("nav, header") && { nav: true }) })).filter(l => /^https?:/.test(l.url));
    return { found: out, links, ids: [...all("[id]").map(e => e.id), ...all("a[name]").map(e => e.name)], lang: document.documentElement.lang.toLowerCase(), facts, routes: turns.has(globalThis) || typeof globalThis.onhashchange === "function", short: [...new Set(short)], others: all("link[rel=alternate][hreflang]").map(l => l.href), lines: [...new Set(lines)].filter(t => t.length > 24 && t.split(" ").length > 4 && t.length < 400).slice(0, 200) };
  }
  const labelOnly = l => { const c = l.cloneNode(true); c.querySelectorAll("input, select, textarea, option").forEach(x => x.remove()); return clean(c.textContent); };
  globalThis.__look = { fold, dead, find, near, value, names, tag, seen, read, wide, contrast, clean };
}
