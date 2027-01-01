"use strict";
// O que toda a interface usa: textos em várias línguas, estado, desfazer, imagens e campos.
const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...children) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(props ?? {})) if (v !== undefined && v !== false) k in n && k !== "list" ? n[k] = v : n.setAttribute(k, v); n.append(...children.flat(3).filter(c => c !== null && c !== undefined && c !== false && c !== "")); return n; };
let lang = "pt";
/** Um texto da interface. As outras línguas estão em lang.js. */
const L = (pt, en, vars) => textIn(lang, pt, en, vars);
const named = pair => textIn(lang, pair[0], pair[1]);
const button = (text, onclick, className = "", props = {}) => el("button", { type: "button", onclick, className, ...props }, text);
const slug = (text, taken = []) => { const base = text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "x"; let out = base; for (let i = 2; taken.includes(out) || ["coins", "heart", "key"].includes(out); i++) out = `${base}-${i}`; return out; };

/** game é o jogo que se está a fazer. room, brush e spot são a sala aberta, o que se pinta e o quadrado escolhido. */
const App = { game: null, tab: "maps", room: "", brush: null, shape: "brush", spot: null, person: "", zoom: 2, past: [], future: [], last: "", files: {} };
const Game = () => App.game, Room = () => Game().rooms[App.room];
const snapshot = () => JSON.stringify(Game());
let settling = 0, saving = 0;
/** Chama-se depois de qualquer mudança. Mudanças seguidas contam como uma. */
function touch() { clearTimeout(settling); settling = setTimeout(settle, 400); Board.draw(); buttons(); }
function settle() { clearTimeout(settling); const now = snapshot(); if (now === App.last) return; App.past.push(App.last); App.past.splice(0, App.past.length - 100); App.future = []; App.last = now; buttons(); save(); inspect(); }
function restore(text) { App.game = JSON.parse(text); App.last = text; if (!Room()) App.room = Object.keys(Game().rooms)[0]; if (!Game().people?.[App.person]) App.person = ""; App.spot = null; save(); refresh(); }
const undo = () => { settle(); if (App.past.length) { App.future.push(App.last); restore(App.past.pop()); } }, redo = () => { settle(); if (App.future.length) { App.past.push(App.last); restore(App.future.pop()); } };
const draftOf = () => JSON.stringify({ game: Game(), room: App.room, seen: Tutorial.seen });
const save = () => { clearTimeout(saving); saving = setTimeout(() => easytp.save(draftOf()), 800); };
const buttons = () => { $("undo").disabled = !App.past.length && snapshot() === App.last; $("redo").disabled = !App.future.length; };
const notice = (text, time = 6000) => { $("notice").textContent = text; clearTimeout(notice.timer); notice.timer = setTimeout(() => { $("notice").textContent = ""; }, time); };

// ---------- imagens ----------
const toCanvas = s => { const c = el("canvas", { width: s.w, height: s.h }); c.getContext("2d").putImageData(new ImageData(s.data, s.w, s.h), 0, 0); return c; };
const Pics = {
  cache: new Map(), own: new Map(),
  keep(key, make) { if (!this.cache.has(key)) this.cache.set(key, toCanvas(make())); return this.cache.get(key); },
  tiles: theme => Pics.keep(`t:${theme}`, () => Art.themeSheet(theme ?? "field")),
  /** A imagem de "hero", "npc:bia", "item:flor", "enemy:w"... a da pessoa, se houver. */
  of(name) {
    const swap = Game()?.images?.[name], mine = swap && this.own.get(swap.file ?? swap); if (mine) return mine; const [kind, id] = name.split(":"), C = Core.COLORS, g = Game();
    if (kind === "hero") return this.keep(`p:${g.hero}`, () => Art.peopleSheet(g.hero ?? "boy")); if (kind === "npc") { const p = g.people?.[id] ?? {}; return this.keep(`p:${p.look}:${p.color}`, () => Art.peopleSheet(p.look ?? "elder", C[p.color])); }
    if (kind === "item") { const i = g.items?.[id] ?? { look: "key" }; return this.keep(`i:${i.look}:${i.color}`, () => Art.item(i.look ?? "gem", C[i.color])); } if (kind === "enemy") { const e = World.enemyOf(g, id); return this.keep(`e:${e.look}:${e.color}`, () => Art.monsterSheet(e.look, C[e.color])); }
    if (kind === "scene") return this.keep(name, () => Art.scene(id)); if (kind === "tiles") return this.tiles(id); return this.keep(name, () => ({ coin: Art.coin, heart: () => Art.item("heart"), key: () => Art.item("key") })[name]?.() ?? Art.item("gem"));
  },
  still: name => { const s = Game()?.images?.[name]; return Boolean(s && !s.sheet && Pics.own.get(s.file ?? s)); },
  /** Abre as imagens que a pessoa escolheu. */
  async load() { for (const v of Object.values(Game().images ?? {})) { const code = v.file ?? v; if (this.own.has(code)) continue; try { this.own.set(code, await Play.image(new URL(easytp.url(code), document.baseURI).href)); } catch { /* fica a nossa */ } } },
  /** Um ícone de 16 por 16, a um tamanho qualquer. */
  icon(name, size = 32, theme) {
    const c = el("canvas", { width: 16, height: 16, ariaHidden: "true" }), g = c.getContext("2d"); g.imageSmoothingEnabled = false; c.style.width = c.style.height = `${size}px`;
    if (World.ORDER.includes(name)) Play.square(g, this.tiles(theme ?? Room()?.theme), name, 0, 0); else { const img = this.of(name), one = this.still(name), w = /^(hero|npc)/.test(name) && !one ? img.width / 3 : /^enemy/.test(name) && !one ? img.width / 2 : name === "coin" ? 16 : img.width, h = /^(hero|npc)/.test(name) && !one ? img.height / 3 : img.height, k = 16 / Math.max(w, h); g.drawImage(img, 0, 0, w, h, (16 - w * k) / 2, 16 - h * k, w * k, h * k); } return c;
  },
  face(look, color, size = 40) { const c = el("canvas", { width: 16, height: 16, ariaHidden: "true" }); c.style.width = c.style.height = `${size}px`; c.getContext("2d").drawImage(this.keep(`p:${look}:${color}`, () => Art.peopleSheet(look, Core.COLORS[color])), 0, 0, 16, 16, 0, 0, 16, 16); return c; }
};
/** Pede uma imagem da pessoa para uma coisa. */
async function swap(name) { const [file] = await easytp.pick([".png", ".jpg", ".jpeg", ".webp", ".gif"]); if (!file) return; try { Pics.own.set(file.file, await Play.image(new URL(easytp.url(file.file), document.baseURI).href)); } catch { return notice(L("Não consegui abrir esta imagem. Usa PNG, JPG ou WebP.", "I couldn't open this picture. Use PNG, JPG or WebP.")); } (Game().images ??= {})[name] = { file: file.file, name: file.name }; touch(); refresh(); }
const swapField = name => { const now = Game().images?.[name]; return el("div", { className: "swap" }, button(now ? L("Trocar a imagem", "Change the picture") : L("Usar uma imagem minha", "Use my own picture"), () => swap(name), "small"), now && Field.check(L("Tem 3 colunas e 3 linhas (parado e a andar, de frente, de costas e de lado)", "It has 3 columns and 3 rows (standing and walking, front, back and side)"), now.sheet, v => { if (v) now.sheet = true; else delete now.sheet; touch(); refresh(); }), now && button(L("Voltar à original", "Back to the original"), () => { delete Game().images[name]; touch(); refresh(); }, "small plain")); };

// ---------- campos ----------
const Field = {
  text(label, target, key, { long = false, hint, placeholder = "", after, rows = 2 } = {}) { const input = el(long ? "textarea" : "input", { ...(long ? { rows } : { type: "text" }), value: target[key] ?? "", placeholder }); input.addEventListener("input", () => { if (input.value) target[key] = input.value; else delete target[key]; touch(); after?.(input.value); }); return el("label", { className: "field" }, el("span", {}, label), input, hint && el("small", {}, hint)); },
  /** Um texto com páginas: uma linha vazia separa-as. */
  pages(label, target, key, hint) { const input = el("textarea", { rows: 3, value: World.list(target[key]).join("\n\n") }); input.addEventListener("input", () => { const pages = input.value.split(/\n\s*\n/).map(t => t.trim()).filter(Boolean); if (!pages.length) delete target[key]; else target[key] = pages.length === 1 ? pages[0] : pages; touch(); }); return el("label", { className: "field" }, el("span", {}, label), input, hint && el("small", {}, hint)); },
  select(label, value, options, change, bare) { const input = el("select", bare ? { ariaLabel: label } : {}, options.map(([v, text]) => el("option", { value: v }, text))); input.value = value ?? ""; input.addEventListener("input", () => change(input.value)); return bare ? input : el("label", { className: "field" }, el("span", {}, label), input); },
  check(label, value, change) { const input = el("input", { type: "checkbox", checked: Boolean(value) }); input.addEventListener("input", () => change(input.checked)); return el("label", { className: "check" }, input, el("span", {}, label)); },
  chips: (label, value, options, change) => el("fieldset", { className: "chips" }, el("legend", {}, label), options.map(([v, text]) => button(text, () => change(v), "", { ariaPressed: String(v === value) }))),
  range(label, target, key, min, max, step, normal, after) { const out = el("output", {}, target[key] ?? normal), input = el("input", { type: "range", min, max, step, value: target[key] ?? normal }); input.addEventListener("input", () => { out.textContent = target[key] = Number(input.value); touch(); after?.(); }); return el("label", { className: "field range" }, el("span", {}, label, out), input); },
  number(label, value, min, max, change) { const input = el("input", { type: "number", min, max, value }); input.addEventListener("change", () => { const v = Math.round(Number(input.value)); if (Number.isFinite(v)) change(Math.max(min, Math.min(max, v))); }); return el("label", { className: "field number" }, el("span", {}, label), input); },
  looks: (label, options, value, draw, change) => el("fieldset", { className: "looks" }, el("legend", {}, label), Object.entries(options).map(([id, pair]) => button(draw(id), () => change(id), "", { ariaPressed: String(id === value), title: named(pair), ariaLabel: named(pair) }))),
  colors: (value, change) => el("fieldset", { className: "colors" }, el("legend", {}, L("Cor", "Color")), button("", () => change(""), "none", { ariaPressed: String(!value), title: L("A original", "The original"), ariaLabel: L("A original", "The original") }), Object.entries(Core.COLORS).map(([id, c]) => { const b = button("", () => change(id), "", { ariaPressed: String(id === value), title: named(COLOR_NAMES[id]), ariaLabel: named(COLOR_NAMES[id]) }); b.style.background = c; return b; }))
};
const COLOR_NAMES = { red: ["Vermelho", "Red"], orange: ["Laranja", "Orange"], yellow: ["Amarelo", "Yellow"], green: ["Verde", "Green"], blue: ["Azul", "Blue"], purple: ["Roxo", "Purple"], pink: ["Rosa", "Pink"], brown: ["Castanho", "Brown"], white: ["Branco", "White"], black: ["Preto", "Black"] };
const ask = (title, text, yes) => new Promise(done => { const d = el("dialog", {}, el("form", { method: "dialog" }, el("h2", {}, title), text && el("p", {}, text), el("div", { className: "bar" }, el("button", { value: "yes", className: "main" }, yes), el("button", { value: "" }, L("Cancelar", "Cancel"))))); d.addEventListener("close", () => { d.remove(); done(d.returnValue === "yes"); }); document.body.append(d); d.showModal(); });
