"use strict";
// Mostra o jogo e recebe os comandos: teclado, dedos e comando. As regras estão em world.js.
globalThis.Play = (() => {
  const N = 16, calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const el = (tag, props = {}, ...children) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(props)) if (v !== undefined && v !== false) k in n ? n[k] = v : n.setAttribute(k, v); n.append(...children.flat().filter(c => c || c === 0)); return n; };
  /** Que quadrado do tema se desenha em cada sítio, conforme o que está à volta. */
  function look(game, room, x, y, time = 0) {
    const get = (a, b) => World.at(room, a, b), kind = (a, b) => { const c = get(a, b); const m = World.meaning(game, c); return c === undefined ? "out" : m?.look === "boat" ? "water" : m?.kind; }, c = get(x, y), m = World.meaning(game, c ?? "#"), h = (x * 7 + y * 13 + x * y) % 11, ground = h < 6 ? "ground0" : h < 8 ? "ground1" : h < 10 ? "ground2" : "ground3", door = (a, b) => /[1-9]/.test(get(a, b) ?? "") && !game.legend?.[get(a, b)];
    if (c === undefined) return "wallTop"; if (m.kind === "wall") return ["wall", "out"].includes(kind(x, y + 1)) || get(x, y + 1) === undefined ? "wallTop" : "wallFront";
    if (m.kind === "house") { const low = kind(x, y + 1) !== "house" && !door(x, y + 1); return low ? (x + y) % 2 ? "houseWindow" : "houseWall" : kind(x, y + 2) !== "house" && !door(x, y + 2) || door(x, y + 1) ? "roofEdge" : "roof"; }
    if (m.kind === "tree") return "tree"; if (m.kind === "rock") return "rock"; if (m.kind === "water") return ["water", "bridge", "out"].includes(kind(x, y - 1)) ? `water${time * 1.4 % 2 | 0}` : "shore"; if (m.kind === "path" || m.kind === "bridge" || m.kind === "spikes") return m.kind; if (m.kind === "plants") return `plants${h % 2}`;
    if (m.thing === "door") { const hard = k => k === "wall" || k === "house"; if (hard(kind(x, y - 1)) || kind(x - 1, y) === "house" || kind(x + 1, y) === "house") return "door"; if (y === 0 && hard(kind(x - 1, y) ?? "")) return "door"; return x === 0 || y === 0 || x === room.map[0].length - 1 || y === room.map.length - 1 || hard(kind(x - 1, y)) || hard(kind(x + 1, y)) ? "path" : "stairs"; }
    const by = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => kind(x + a, y + b)); return by.filter(k => k === "path").length > 1 ? "path" : m.look === "boat" && by.includes("water") ? `water${time * 1.4 % 2 | 0}` : by.filter(k => k === "bridge").length > 1 || by.includes("bridge") && by.filter(k => k === "water").length > 1 ? "bridge" : ground;
  }
  const under = id => ["tree", "rock"].includes(id);
  /** Desenha um quadrado do tema. sheet é a imagem do tema. */
  function square(g, sheet, id, x, y, size = N) { const i = World.ORDER.indexOf(id); g.drawImage(sheet, i % World.ROW * N, (i / World.ROW | 0) * N, N, N, x, y, size, size); }
  /** Uma coisa grande: assenta no fundo do quadrado e cresce para cima. */
  const stand = (g, img, x, y) => g.drawImage(img, Math.round(x + N / 2 - img.width / 2), y + N - img.height);
  const tileOf = t => ({ lock: "lock", gate: t.opened ? "gateOpen" : "gate", plate: t.down ? "plateDown" : "plate", block: "block", chest: t.opened ? "chestOpen" : "chest", sign: "sign", end: "end" })[t.thing];
  /** Um boneco: as nossas folhas têm três colunas e três linhas. Uma imagem da pessoa pode ser só uma. */
  function person(g, img, dir, frame, x, y, still) { const flip = dir === "left"; g.save(); g.translate(x, y); if (flip) g.scale(-1, 1); if (still) { const w = N * 1.15, h = w * img.height / img.width; g.drawImage(img, -w / 2, N / 2 - h, w, h); } else { const w = img.width / 3, h = img.height / 3, row = dir === "down" ? 0 : dir === "up" ? 1 : 2; g.drawImage(img, frame * w, row * h, w, h, -N / 2, N / 2 - N * h / w, N, N * h / w); } g.restore(); }
  const image = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(src)); i.src = src; });

  /**
   * root: onde fica. images: { "hero": imagem, ... }. still: os nomes das que são uma só imagem.
   * test: começa logo, sem título, e não guarda. from: { room, x, y }. sounds: { "hit": endereço }. key: onde se guarda.
   */
  function start(root, game, { images, still = new Set(), test = false, from, sounds = {}, key = `topdown:${game.name}`, onquit } = {}) {
    const W = World.Session.WORDS[game.language] ?? World.Session.WORDS.en, canvas = el("canvas", { className: "td-view" }), hud = el("div", { className: "td-hud" }), toast = el("div", { className: "td-toast", role: "status" }), talk = el("div", { className: "td-talk", hidden: true }), menu = el("div", { className: "td-menu", hidden: true }), touch = el("div", { className: "td-touch", hidden: true }), stick = el("i"), pad = el("div", { className: "td-stick" }, stick), actButton = el("button", { type: "button", className: "td-act", ariaLabel: W.act }, "A"), shootButton = el("button", { type: "button", className: "td-act td-shoot", ariaLabel: W.shoot }, "B"), pauseButton = el("button", { type: "button", className: "td-pause", ariaLabel: W.pause }, el("i"), el("i"));
    const g = canvas.getContext("2d"), held = new Set(), queue = { act: false, shoot: false }, bits = [], audio = {}; let session, last = 0, frame = 0, fade = 0, paused = true, scale = 3, dead = false, thumb = null, muted = false, walk = 0, was = {}, hudText = "", shade = null;
    touch.append(pad, shootButton, actButton); root.classList.add("td-root"); root.replaceChildren(canvas, hud, toast, touch, talk, pauseButton, menu); root.tabIndex = -1;

    // ---------- sons, só os que a pessoa escolher ----------
    const play = name => { if (muted || !sounds[name]) return; const a = audio[name] ??= new Audio(sounds[name]); if (name === "music") { a.loop = true; a.volume = .5; } else a.currentTime = 0; a.play()?.catch(() => {}); }, quiet = () => { for (const a of Object.values(audio)) a.pause(); };

    // ---------- o que acontece ----------
    const say = (text, icon) => { toast.replaceChildren(...[icon, el("span", {}, text)].filter(Boolean)); toast.classList.remove("show"); void toast.offsetWidth; toast.classList.add("show"); };
    const icon = (name, size = 32) => { const img = images[name]; if (!img) return ""; const c = el("canvas", { width: N, height: N, ariaHidden: "true" }), k = c.getContext("2d"), side = /^(npc|hero)/.test(name) && !still.has(name) ? img.width / 3 : name === "coin" ? N : Math.min(img.width, img.height); c.style.width = c.style.height = `${size}px`; k.imageSmoothingEnabled = false; k.drawImage(img, 0, 0, side, side, 0, 0, N, N); return c; };
    const burst = (x, y, color, n = 8) => { if (!calm()) for (let i = 0; i < n; i++) { const a = i / n * 6.28 + Math.random(), v = 1.5 + Math.random() * 2.5; bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: .35 + Math.random() * .2, color }); } };
    const itemIcon = what => icon(what === "coins" ? "coin" : what === "heart" ? "heart" : images[`item:${what}`] ? `item:${what}` : "key");
    function on(what, d) {
      play({ hit: "hit", beat: "beat", hurt: "hurt", give: "give", talk: "talk", chest: "chest", unlock: "unlock", door: "door", push: "push", gate: "gate", plate: "push", swing: "swing", shoot: "shoot", spit: "shoot", lose: "lose", win: "win" }[what]);
      if (what === "room") { if (d.title) say(d.title); } else if (what === "door") fade = calm() ? 0 : .35; else if (what === "give" && d.what !== "coins" && d.what !== "heart") say(`${W.got}: ${d.n > 1 ? `${d.n} × ` : ""}${d.item?.name ?? (d.what === "key" ? game.items?.key?.name ?? "🗝" : d.what)}`, itemIcon(d.what)); else if (what === "give") { const at = d.from ?? session.hero; if (d.what === "coins") burst(at.x, at.y, "#f3c93f", 5); if (d.from?.thing === "chest") say(`${W.got}: ${d.n}`, itemIcon(d.what)); }
      else if (what === "quest") { say(`${d.now === "done" ? W.done : W.new}: ${game.quests[d.id].title}`); play("quest"); } else if (what === "beat") burst(d.x, d.y, "#ffffff", d.boss ? 24 : 9); else if (what === "hit") burst(d.x, d.y, "#ffe48a", 4); else if (what === "talk") drawTalk(); else if (what === "quiet") talk.hidden = true; else if (what === "unlock") burst(d.x, d.y, "#a5713f"); else if (what === "win") setTimeout(() => ending(d.text), 500);
      if (["door", "chest", "unlock", "gate", "quest"].includes(what)) setTimeout(save, 0);
    }
    const save = () => { if (test || !session || session.over) return; try { localStorage.setItem(key, JSON.stringify(session.save())); } catch { /* joga-se na mesma */ } }, saved = () => { if (test) return null; try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } }, forget = () => { try { localStorage.removeItem(key); } catch { /* idem */ } };

    // ---------- conversas ----------
    function drawTalk() {
      const t = session.talk; if (!t) { talk.hidden = true; return; } const who = game.people?.[t.who?.npc], text = t.pages[t.page], face = t.who?.npc && images[`npc:${t.who.npc}`] ? el("div", { className: "td-face" }, icon(`npc:${t.who.npc}`, 64)) : "";
      const options = session.asking ? el("div", { className: "td-options" }, t.options.map((o, i) => el("button", { type: "button", onclick: e => { e.stopPropagation(); session.next(i); drawTalk(); root.focus(); }, onpointerenter: () => { t.choice = i; mark(); } }, o))) : ""; const mark = () => [...options.children ?? []].forEach((b, i) => b.classList.toggle("on", i === t.choice));
      talk.hidden = false; talk.replaceChildren(...[face, el("div", { className: "td-words" }, who?.name && el("strong", {}, who.name), text && el("p", {}, text), options), !options && el("i", { className: "td-more" })].filter(Boolean)); mark();
    }
    talk.addEventListener("click", () => { if (!session.asking) { session.next(); drawTalk(); } });

    // ---------- menus ----------
    const choice = (text, onclick, main) => el("button", { type: "button", onclick, className: main ? "main" : "" }, text), show = (...parts) => { menu.hidden = false; menu.replaceChildren(el("div", { className: "td-card" }, ...parts.filter(Boolean))); menu.querySelector("button")?.focus({ preventScroll: true }); };
    function title() { paused = true; const old = saved(); session = new World.Session(game, { saved: old }); hud.replaceChildren(); menu.className = "td-menu td-title"; show(el("h1", {}, game.name), game.description && el("p", {}, game.description), old && choice(W.go, () => begin(old), true), choice(old ? W.restart : W.start, () => { forget(); begin(); }, !old), el("small", {}, coarse() ? "" : `${W.keys}${["bow", "both"].includes(game.weapon) ? `. ${W.bow}` : ""}.`)); }
    function begin(state) { session = new World.Session(game, { saved: state, on }); if (from && !state) session.enter(from.room, from.x, from.y, "down"); menu.hidden = true; paused = false; held.clear(); fade = calm() ? 0 : .35; drawHud(true); play("music"); root.focus(); if (!state && !from && game.intro) session.say([game.intro].flat()); save(); }
    function pause() { if (paused || session?.over) return; paused = true; save(); const list = Object.entries(session.state.quests); menu.className = "td-menu"; show(el("h2", {}, W.pause), el("h3", {}, W.quests), list.length ? el("ul", {}, list.map(([id, now]) => el("li", { className: now }, el("strong", {}, game.quests[id]?.title ?? id), now === "doing" && game.quests[id]?.text ? el("span", {}, game.quests[id].text) : ""))) : el("p", {}, W.none), choice(W.go, resume, true), Object.keys(sounds).length && choice(muted ? "🔇" : "🔊", e => { muted = !muted; e.target.textContent = muted ? "🔇" : "🔊"; muted ? quiet() : play("music"); }), choice(W.restart, () => { forget(); begin(); })); }
    function resume() { menu.hidden = true; paused = false; held.clear(); root.focus(); }
    function ending(text) { if (dead) return; forget(); paused = true; menu.className = "td-menu td-title"; show(el("h1", {}, W.win), text && el("p", {}, text), choice(W.again, () => begin(), true)); }
    pauseButton.onclick = pause;

    // ---------- vida, moedas e o que se tem ----------
    function drawHud(force) {
      const s = session.state, now = JSON.stringify([s.hearts, session.most, s.coins, s.items, s.has.bow, Object.entries(s.quests)]); if (!force && now === hudText) return; hudText = now; shootButton.hidden = !s.has.bow; const doing = Object.entries(s.quests).filter(([, v]) => v === "doing").at(-1)?.[0];
      hud.replaceChildren(el("div", { className: "td-hearts", role: "img", ariaLabel: `${s.hearts} / ${session.most}` }, Array.from({ length: session.most }, (_, i) => icon(i < s.hearts ? "heart" : "heartEmpty", 26))), el("div", { className: "td-bag" }, s.coins > 0 && el("span", {}, icon("coin", 24), s.coins), Object.entries(s.items).map(([id, n]) => el("span", { title: game.items?.[id]?.name ?? id }, itemIcon(id), n > 1 ? n : ""))), doing ? el("p", {}, game.quests[doing]?.title) : "");
      for (const c of hud.querySelectorAll(".td-bag canvas")) c.style.width = c.style.height = "26px";
    }

    // ---------- comandos ----------
    const coarse = () => matchMedia("(pointer: coarse)").matches, MOVE = { ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right", ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down" };
    /** Uma direção carregada uma vez: muda de botão num menu ou de resposta numa conversa. Diz se serviu para isso. */
    function tip(dir) {
      const by = ["left", "up"].includes(dir) ? -1 : 1;
      if (!menu.hidden) { const all = [...menu.querySelectorAll("button")], i = all.indexOf(document.activeElement); all[i < 0 ? 0 : (i + by + all.length) % all.length]?.focus(); return true; }
      if (!session?.talk || !session.asking) return false; const t = session.talk; t.choice = (t.choice + by + t.options.length) % t.options.length; [...talk.querySelectorAll(".td-options button")].forEach((b, i) => b.classList.toggle("on", i === t.choice)); return true;
    }
    function down(e) {
      if (dead || e.ctrlKey || e.metaKey || e.altKey) return; if (!menu.hidden) { if (["ArrowDown", "ArrowUp"].includes(e.key)) { e.preventDefault(); tip(MOVE[e.key]); } if (e.key === "Escape" && !menu.classList.contains("td-title")) resume(); return; }
      if (e.key === "Escape" || e.code === "KeyP") { e.preventDefault(); if (test && onquit && e.key === "Escape") return onquit(); return pause(); } const dir = MOVE[e.code]; if (dir || ["Space", "Enter", "KeyE", "KeyZ", "KeyX", "KeyK"].includes(e.code)) e.preventDefault();
      if (dir && !e.repeat && tip(dir)) return;
      if (dir) { held.add(dir); return; } if (e.repeat) return; if (["Space", "Enter", "KeyE", "KeyZ"].includes(e.code)) queue.act = true; if (["KeyX", "KeyK"].includes(e.code)) queue.shoot = true;
    }
    const up = e => { const dir = MOVE[e.code]; if (dir) held.delete(dir); }, blur = () => { held.clear(); if (!test) pause(); }, hide = () => { if (document.hidden) { quiet(); blur(); } else if (!muted && session && !paused) play("music"); };
    addEventListener("keydown", down); addEventListener("keyup", up); addEventListener("blur", blur); document.addEventListener("visibilitychange", hide);
    const point = e => { const r = pad.getBoundingClientRect(), x = (e.clientX - r.left - r.width / 2) / (r.width / 2), y = (e.clientY - r.top - r.height / 2) / (r.height / 2), d = Math.hypot(x, y); thumb = { x: x / Math.max(1, d), y: y / Math.max(1, d) }; stick.style.translate = `${thumb.x * 34}px ${thumb.y * 34}px`; }, letGo = () => { thumb = null; stick.style.translate = ""; };
    pad.addEventListener("pointerdown", e => { pad.setPointerCapture(e.pointerId); point(e); }); pad.addEventListener("pointermove", e => { if (thumb) point(e); }); pad.addEventListener("pointerup", letGo); pad.addEventListener("pointercancel", letGo); actButton.addEventListener("pointerdown", e => { e.preventDefault(); queue.act = true; }); shootButton.addEventListener("pointerdown", e => { e.preventDefault(); queue.shoot = true; });
    const fingers = () => { touch.hidden = false; root.classList.add("td-fingers"); }; if (coarse()) fingers(); root.addEventListener("touchstart", fingers, { once: true, passive: true });
    function input() {
      let x = (held.has("right") ? 1 : 0) - (held.has("left") ? 1 : 0), y = (held.has("down") ? 1 : 0) - (held.has("up") ? 1 : 0); if (thumb && Math.hypot(thumb.x, thumb.y) > .25) ({ x, y } = thumb);
      const joy = [...navigator.getGamepads?.() ?? []].find(Boolean); if (joy) { const b = i => Boolean(joy.buttons[i]?.pressed), ax = joy.axes[0] ?? 0, ay = joy.axes[1] ?? 0; if (Math.hypot(ax, ay) > .3) { x = ax; y = ay; } x += (b(15) ? 1 : 0) - (b(14) ? 1 : 0); y += (b(13) ? 1 : 0) - (b(12) ? 1 : 0); const now = { act: b(0), shoot: b(2) || b(1), menu: b(9), dir: Math.hypot(x, y) < .5 ? "" : Math.abs(x) > Math.abs(y) ? x < 0 ? "left" : "right" : y < 0 ? "up" : "down" }; if (now.dir && now.dir !== was.dir) tip(now.dir); if (now.act && !was.act) { if (!menu.hidden) (menu.contains(document.activeElement) ? document.activeElement : menu.querySelector("button"))?.click(); else queue.act = true; } if (now.shoot && !was.shoot) queue.shoot = true; if (now.menu && !was.menu) menu.hidden ? pause() : menu.classList.contains("td-title") || resume(); was = now; }
      const out = { x, y, act: queue.act, shoot: queue.shoot }; queue.act = queue.shoot = false; return out;
    }

    // ---------- desenhar ----------
    function resize() { const r = root.getBoundingClientRect(), dpr = Math.min(3, devicePixelRatio || 1); canvas.width = Math.max(1, Math.round(r.width * dpr)); canvas.height = Math.max(1, Math.round(r.height * dpr)); scale = Math.max(1, Math.floor(Math.min(canvas.width / (10.5 * N), canvas.height / (8.5 * N)))); }
    const watcher = new ResizeObserver(resize); watcher.observe(root); resize();
    function draw() {
      const h = session.hero, room = session.room, vw = canvas.width / scale, vh = canvas.height / scale, rw = session.w * N, rh = session.h * N, px = h.x * N + N / 2, py = h.y * N + N / 2, shake = session.shake > 0 && !calm() ? Math.sin(session.time * 90) * session.shake * 8 : 0;
      const cx = Math.round((rw <= vw ? (rw - vw) / 2 : Math.max(0, Math.min(rw - vw, px - vw / 2))) * scale) / scale, cy = Math.round((rh <= vh ? (rh - vh) / 2 : Math.max(0, Math.min(rh - vh, py - vh / 2))) * scale) / scale, sheet = images[`tiles:${room.theme ?? "field"}`];
      g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false; g.fillStyle = "#17131f"; g.fillRect(0, 0, canvas.width, canvas.height); g.setTransform(scale, 0, 0, scale, Math.round((-cx + shake) * scale), Math.round(-cy * scale));
      const x0 = Math.max(0, Math.floor(cx / N)), x1 = Math.min(session.w - 1, Math.ceil((cx + vw) / N)), y0 = Math.max(0, Math.floor(cy / N)), y1 = Math.min(session.h - 1, Math.ceil((cy + vh) / N));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const custom = room.map[y][x], own = images[`tile:${custom}`]; square(g, sheet, look(game, room, x, y, session.time), x * N, y * N); if (own) g.drawImage(own, x * N, y * N, N, N); }
      const at = t => [t.x * N, t.y * N], beatFrame = session.time * 4 % 2 | 0, all = session.things.filter(t => t.thing !== "door" && t.x > x0 - 3 && t.x < x1 + 3 && t.y > y0 - 3 && t.y < y1 + 3).map(t => [["plate", "gate"].includes(t.thing) && (t.thing === "plate" || t.opened) ? -99 : t.y, t]); all.push([h.y + .01, h]); all.sort((a, b) => a[0] - b[0]);
      const glow = (name, x, y) => { const img = images[name] ?? images["item:" + name] ?? images.key, w = Math.min(N, N * img.width / img.height); g.drawImage(img, x + (N - w) / 2, y + Math.round(Math.sin(session.time * 3 + x) * 1.2), w, N * Math.min(1, img.height / img.width)); };
      for (const [, t] of all) {
        if (t === h) { if (h.hurt && session.time * 16 % 2 < 1) continue; walk = h.moving ? walk : 0; const f = h.moving ? 1 + (session.time * 7 % 2 | 0) : 0, [u, v] = World.DIRS[h.dir]; const hit = () => { if (h.swing <= 0) return; g.save(); g.translate(h.x * N + N / 2 + u * 9, h.y * N + N / 2 + v * 9); g.rotate(Math.atan2(v, u)); g.globalAlpha = Math.min(1, h.swing * 9); g.drawImage(images.swing, -N / 2 - 2, -N / 2 - 2, N + 4, N + 4); g.restore(); }; if (h.dir === "up") hit(); person(g, images.hero, h.dir, f, h.x * N + N / 2, h.y * N + N / 2 - 1, still.has("hero")); if (h.dir !== "up") hit(); continue; }
        const [x, y] = at(t), id = tileOf(t); if (t.thing === "sign" && t.look && images[`scene:${t.look}`]) { stand(g, images[`scene:${t.look}`], x, y); continue; } if (id) { const own = images[`tile:${t.letter}`]; own ? g.drawImage(own, x, y, N, N) : square(g, sheet, id, x, y); if (t.thing === "end" && !images[`tile:${t.letter}`]) continue; continue; }
        if (t.thing === "npc") { person(g, images[`npc:${t.npc}`] ?? images.hero, t.face ?? "down", 0, x + N / 2, y + N / 2 - 1 - (session.time * 1.2 + t.hx) % 2 * .3, still.has(`npc:${t.npc}`)); continue; }
        if (t.thing === "enemy") { const img = images[`enemy:${t.kind}`], size = N * t.size, one = still.has(`enemy:${t.kind}`), w = one ? img.width : img.width / 2; g.save(); g.translate(x + N / 2, y + N / 2 - (t.flies ? 3 + Math.sin(session.time * 5) : 0)); if (t.left) g.scale(-1, 1); if (t.hurt) g.filter = "brightness(2.2) saturate(.3)"; g.drawImage(img, one ? 0 : beatFrame * w, 0, w, img.height, -size / 2, size / 2 - size * img.height / w, size, size * img.height / w); g.restore(); if (t.boss) { g.fillStyle = "#17131f"; g.fillRect(x - 9, y - size / 2 - 1, 34, 5); g.fillStyle = "#e2404f"; g.fillRect(x - 8, y - size / 2, 32 * Math.max(0, t.life / t.full), 3); } continue; }
        if (t.thing === "coin") g.drawImage(images.coin, (session.time * 3 + t.x) % 2 < 1.4 ? 0 : N, 0, N, N, x, y, N, N); else glow(t.thing === "heart" ? "heart" : t.thing === "key" ? "key" : World.amount(t.item)[1] === "coins" ? "coin" : `item:${World.amount(t.item)[1]}`, x, y);
      }
      for (const p of session.shots) { g.save(); g.translate(p.x * N + N / 2, p.y * N + N / 2); if (!p.foe) g.rotate(Math.atan2(p.vy, p.vx)); g.drawImage(p.foe ? images.spit : images.arrow, -N / 2, -N / 2, N, N); g.restore(); }
      for (const b of bits) { g.fillStyle = b.color; g.fillRect(b.x * N + N / 2 - 1, b.y * N + N / 2 - 1, 2, 2); }
      if (room.dark) { shade ??= document.createElement("canvas"); const w = Math.ceil(vw), k = Math.ceil(vh); if (shade.width !== w || shade.height !== k) { shade.width = w; shade.height = k; } const c = shade.getContext("2d"), lamp = (x, y, r) => { const f = c.createRadialGradient(x, y, r * .35, x, y, r); f.addColorStop(0, "#000"); f.addColorStop(1, "transparent"); c.fillStyle = f; c.fillRect(x - r, y - r, r * 2, r * 2); }; c.globalCompositeOperation = "source-over"; c.clearRect(0, 0, w, k); c.fillStyle = "rgb(12 8 28 / .88)"; c.fillRect(0, 0, w, k); c.globalCompositeOperation = "destination-out"; lamp(px - cx, py - cy, 74 + (calm() ? 0 : Math.sin(session.time * 6) * 1.5)); for (const p of session.shots) lamp(p.x * N + N / 2 - cx, p.y * N + N / 2 - cy, 20); g.drawImage(shade, cx, cy); }
      if (fade > 0) { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = `rgb(23 19 31 / ${fade / .35})`; g.fillRect(0, 0, canvas.width, canvas.height); }
    }
    function loop(now) {
      if (dead) return; frame = requestAnimationFrame(loop); const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; const pressed = input(); if (!session) return;
      if (!paused) { const talking = session.talk; session.step(dt, pressed); if (talking && pressed.act) drawTalk(); fade = Math.max(0, fade - dt); for (const b of bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt; } bits.splice(0, bits.length, ...bits.filter(b => b.life > 0)); drawHud(); } draw();
    }
    if (test) begin(); else title(); frame = requestAnimationFrame(loop);
    const stop = () => { if (dead) return; save(); dead = true; cancelAnimationFrame(frame); quiet(); watcher.disconnect(); removeEventListener("keydown", down); removeEventListener("keyup", up); removeEventListener("blur", blur); document.removeEventListener("visibilitychange", hide); root.replaceChildren(); root.classList.remove("td-root", "td-fingers"); };
    return { stop, begin, pause, get session() { return session; }, get paused() { return paused; } };
  }
  /** O nome do ficheiro de uma imagem: "npc:bia" fica npc-bia.png. */
  const fileOf = name => `${name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\w-]+/g, "-").toLowerCase()}.png`;
  /** Abre um jogo já exportado: assets/ tem uma imagem por coisa, e game.images diz quais são da pessoa. */
  async function open(root, game, folder = "assets/") {
    const own = game.images ?? {}, names = [...new Set([...World.names(game), ...Object.keys(own)])], still = new Set(Object.entries(own).filter(([, v]) => !v.sheet).map(([k]) => k)), fileFor = n => own[n] ? own[n].file ?? own[n] : folder + fileOf(n);
    const images = Object.fromEntries(await Promise.all(names.map(async n => [n, await image(fileFor(n))]))); return start(root, game, { images, still, sounds: game.sounds });
  }
  return { start, open, look, stand, square, tileOf, person, image, fileOf, under };
})();
