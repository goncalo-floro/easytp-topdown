"use strict";
// O mapa onde se pinta. Por cima ficam as marcas de um mapa de orientação: triângulo no início, dois círculos no fim, e as portas numeradas.
const Board = (() => {
  const N = 16, BRUSH = "#a51d8f"; let canvas, g, wait = 0, drag = null, over = null;
  const spare = () => { const used = new Set([...Object.keys(Game().legend ?? {}), ...Object.keys(World.TILES), ..."123456789"]); return [..."abdfgijlmnpqrtuvxyzABCDEIJKMNOQSUVWXYZ!?@$%&*+-/;<>|çãõéíóúâêôàÇÃÕÉÍÓÚÂÊÔÀñüöäßÑÜÖÄ"].find(c => !used.has(c)); };
  /** A letra de uma coisa com propriedades. Duas iguais usam a mesma. */
  function letterFor(def, fresh = false) { const legend = Game().legend ??= {}, text = JSON.stringify(def), old = !fresh && Object.keys(legend).find(k => JSON.stringify(legend[k]) === text); if (old) return old; const letter = spare(); if (!letter) { notice(L("Já não há letras livres para mais coisas diferentes neste jogo.", "There are no free letters left for more different things in this game.")); return null; } legend[letter] = def; return letter; }
  const get = (x, y, room = Room()) => World.at(room, x, y);
  function set(x, y, letter, room = Room()) { if (get(x, y, room) === undefined || get(x, y, room) === letter) return; const row = [...room.map[y]]; row[x] = letter; room.map[y] = row.join(""); }
  const clear = letter => { for (const r of Object.values(Game().rooms)) r.map = r.map.map(m => m.replaceAll(letter, ".")); };
  /** O número a usar numa porta nova: o de uma que ainda não tem a outra ponta, ou o primeiro livre. */
  function doorNumber() { const all = World.doors(Game()), half = Object.keys(all).find(n => all[n].length === 1 && all[n][0].room !== App.room); return half ?? [..."123456789"].find(n => !all[n]); }
  /** Prepara o que se vai pintar. brush: { letter } ou { make }. */
  function prepare(brush) { if (brush.letter) { if (brush.letter === "P") clear("P"); return brush.letter; } if (brush.door) { const n = brush.number ?? doorNumber(); if (!n) notice(L("Só pode haver 9 portas. Junta duas salas numa só.", "There can only be 9 doors. Merge two rooms into one.")); return n; } const letter = letterFor(brush.def, brush.fresh); if (letter && brush.def.npc) Room().map = Room().map.map(m => m.replaceAll(letter, ".")); return letter; }
  const cellAt = e => { const r = canvas.getBoundingClientRect(), s = r.width / (Room().map[0].length * N); return [Math.floor((e.clientX - r.left) / s / N), Math.floor((e.clientY - r.top) / s / N)]; }, single = b => !b.letter || ["P"].includes(b.letter);
  const line = ([a, b], [x, y]) => { const n = Math.max(Math.abs(x - a), Math.abs(y - b), 1); return Array.from({ length: n + 1 }, (_, i) => [Math.round(a + (x - a) * i / n), Math.round(b + (y - b) * i / n)]); };
  function down(e) {
    if (e.button === 1 || drag) return; const at = cellAt(e); canvas.focus({ preventScroll: true }); try { canvas.setPointerCapture(e.pointerId); } catch { /* sem isto só se perde o traço ao sair do mapa */ } const erase = e.button === 2;
    if (!App.brush && !erase) { App.spot = get(...at) === undefined ? null : at; drag = { from: at, move: get(...at), last: at }; Panels.side(); return draw(); }
    const letter = erase ? "." : prepare(App.brush); if (!letter) return; drag = { from: at, last: at, letter, rect: App.shape === "rect" && !erase && !single(App.brush) }; if (!drag.rect) set(...at, letter); App.spot = !erase && App.brush && (single(App.brush) || World.meaning(Game(), letter)?.thing) ? at : null; touch(); if (App.spot) Panels.side();
  }
  function moved(e) {
    const at = cellAt(e); if (over?.join() !== at.join()) { over = at; draw(); } if (!drag || at.join() === drag.last.join()) return;
    if (drag.move !== undefined) { const m = World.meaning(Game(), drag.move); if (m?.thing && get(...at) !== undefined && !World.meaning(Game(), get(...at))?.thing) { const under = drag.under ?? "."; set(...drag.last, under); drag.under = get(...at); set(...at, drag.move); App.spot = at; drag.last = at; touch(); } return; }
    if (drag.letter && !drag.rect && !(App.brush && single(App.brush) && !App.brush.door && e.buttons !== 2)) for (const [x, y] of line(drag.last, at)) set(x, y, drag.letter); drag.last = at; touch();
  }
  function up() { if (drag?.rect) { const [[a, b], [x, y]] = [drag.from, drag.last]; for (let v = Math.min(b, y); v <= Math.max(b, y); v++) for (let u = Math.min(a, x); u <= Math.max(a, x); u++) set(u, v, drag.letter); touch(); } if (drag) { const one = App.brush && single(App.brush); drag = null; if (one) { App.brush = null; Panels.palette(); } Panels.side(); settle(); } }
  function key(e) {
    const [x, y] = App.spot ?? [0, 0], go = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (go) { e.preventDefault(); App.spot = [Math.max(0, Math.min(Room().map[0].length - 1, x + go[0])), Math.max(0, Math.min(Room().map.length - 1, y + go[1]))]; Panels.side(); return draw(); }
    if (["Enter", " "].includes(e.key) && App.spot) { e.preventDefault(); const letter = App.brush && prepare(App.brush); if (letter) set(x, y, letter); touch(); Panels.side(); } if (["Delete", "Backspace"].includes(e.key) && App.spot) { e.preventDefault(); set(x, y, "."); touch(); Panels.side(); } if (e.key === "Escape") { App.brush = App.spot = null; Panels.palette(); Panels.side(); draw(); }
  }
  /** Desenha uma sala. marks põe as marcas roxas. */
  function paint(g, game, id, { marks = true, scale = 1 } = {}) {
    const room = game.rooms[id], sheet = Pics.tiles(room.theme), w = Math.max(...room.map.map(r => r.length)), all = marks ? World.doors(game) : {}; g.imageSmoothingEnabled = false;
    for (let y = 0; y < room.map.length; y++) for (let x = 0; x < w; x++) Play.square(g, sheet, Play.look(game, room, x, y), x * N, y * N);
    room.map.forEach((row, y) => [...row].forEach((c, x) => {
      const m = World.meaning(game, c); if (!m?.thing || m.thing === "door") return; const X = x * N, Y = y * N, tile = Play.tileOf({ ...m }); if (m.thing === "sign" && m.look) return Play.stand(g, Pics.of(`scene:${m.look}`), X, Y); if (tile) return Play.square(g, sheet, tile, X, Y); const one = n => Pics.still(n);
      if (m.thing === "start") return Play.person(g, Pics.of("hero"), "down", 0, X + 8, Y + 7, one("hero")); if (m.thing === "npc") return Play.person(g, Pics.of(`npc:${m.npc}`), "down", 0, X + 8, Y + 7, one(`npc:${m.npc}`));
      if (m.thing === "enemy") { const img = Pics.of(`enemy:${m.enemy}`), size = N * (World.enemyOf(game, m.enemy).size ?? (World.enemyOf(game, m.enemy).boss ? 2 : 1)), k = one(`enemy:${m.enemy}`) ? img.width : img.width / 2; return g.drawImage(img, 0, 0, k, img.height, X, Y, size, size * img.height / k); }
      const name = m.thing === "item" ? World.amount(m.item)[1] : m.thing, img = Pics.of(name === "coins" || name === "coin" ? "coin" : name === "heart" ? "heart" : m.thing === "item" && name !== "key" ? `item:${name}` : "key"); g.drawImage(img, 0, 0, Math.min(img.width, img.height), img.height, X, Y, N, N);
    }));
    if (!marks) return; g.lineWidth = 1.4 / scale * 1.3; g.strokeStyle = BRUSH; const ring = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); };
    room.map.forEach((row, y) => [...row].forEach((c, x) => { const X = x * N + 8, Y = y * N + 8; if (c === "P") { g.beginPath(); g.moveTo(X, Y - 13); g.lineTo(X + 12, Y + 8); g.lineTo(X - 12, Y + 8); g.closePath(); g.stroke(); } if (World.meaning(game, c)?.thing === "end") { ring(X, Y, 9.5); ring(X, Y, 12.5); } }));
    for (const [n, ends] of Object.entries(all)) for (const e of ends.filter(e => e.room === id)) { const X = e.cells.reduce((s, c) => s + c[0], 0) / e.cells.length * N + 8, Y = e.cells.reduce((s, c) => s + c[1], 0) / e.cells.length * N + 8; g.fillStyle = ends.length === 2 ? "#fff" : "#ffd43b"; g.beginPath(); g.arc(X, Y, 8, 0, 7); g.fill(); g.stroke(); g.fillStyle = "#7d1070"; g.font = "800 11px Overpass, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(n, X, Y + 1); }
  }
  /** As margens do mapa: as colunas e as linhas, contadas como nos avisos, e o nome da sala. */
  function margins(room, w, h, z) {
    const sheet = canvas.parentElement; if (!sheet?.classList.contains("chart")) return; const [over, beside] = sheet.children, caption = sheet.lastElementChild, every = N * z >= 22 ? 1 : 5, key = `${w} ${h} ${z}`; caption.children[0].textContent = room.title || App.room; caption.children[1].textContent = `${w} × ${h}`; if (sheet.dataset.key === key) return; sheet.dataset.key = key;
    const count = (n, side) => Array.from({ length: n }, (_, i) => i + 1).filter(i => i === 1 || i % every === 0).map(i => { const s = el("span", {}, String(i)); s.style[side] = `${(i - .5) * N * z}px`; return s; }); over.style.width = `${w * N * z}px`; beside.style.height = `${h * N * z}px`; over.replaceChildren(...count(w, "left")); beside.replaceChildren(...count(h, "top"));
  }
  function show() {
    const room = Room(); if (!canvas || !room) return; const w = Math.max(...room.map.map(r => r.length)), h = room.map.length, z = App.zoom, dpr = Math.min(2, devicePixelRatio || 1), k = Math.max(1, Math.round(z * dpr)); canvas.width = w * N * k; canvas.height = h * N * k; canvas.style.width = `${w * N * z}px`; canvas.style.height = `${h * N * z}px`; margins(room, w, h, z); g.setTransform(k, 0, 0, k, 0, 0); paint(g, Game(), App.room, { scale: z });
    g.lineWidth = 1 / k; g.strokeStyle = "rgb(20 40 20 / .13)"; g.beginPath(); for (let x = 1; x < w; x++) { g.moveTo(x * N, 0); g.lineTo(x * N, h * N); } for (let y = 1; y < h; y++) { g.moveTo(0, y * N); g.lineTo(w * N, y * N); } g.stroke();
    const box = (a, b, x, y, fill) => { g.lineWidth = 2 / z; g.strokeStyle = BRUSH; if (fill) { g.fillStyle = "rgb(165 29 143 / .2)"; g.fillRect(a * N, b * N, (x - a + 1) * N, (y - b + 1) * N); } g.strokeRect(a * N, b * N, (x - a + 1) * N, (y - b + 1) * N); };
    if (drag?.rect) box(Math.min(drag.from[0], drag.last[0]), Math.min(drag.from[1], drag.last[1]), Math.max(drag.from[0], drag.last[0]), Math.max(drag.from[1], drag.last[1]), true); else if (over && App.brush && get(...over) !== undefined) box(...over, ...over); if (App.spot) { g.setLineDash([3, 2]); box(...App.spot, ...App.spot, true); g.setLineDash([]); }
  }
  const draw = () => { cancelAnimationFrame(wait); wait = requestAnimationFrame(show); };
  function start(node) { canvas = node; g = canvas.getContext("2d"); canvas.addEventListener("pointerdown", down); canvas.addEventListener("pointermove", moved); canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up); canvas.addEventListener("pointerleave", () => { over = null; draw(); }); canvas.addEventListener("contextmenu", e => e.preventDefault()); canvas.addEventListener("keydown", key); }
  /** O tamanho em que a sala cabe toda. */
  function fit() { const box = $("sheet")?.getBoundingClientRect(), room = Room(); if (!box?.width || !room) return; App.zoom = Math.max(1, Math.min(4, Math.floor(Math.min((box.width - 92) / (Math.max(...room.map.map(r => r.length)) * N), (box.height - 122) / (room.map.length * N)) * 4) / 4)); draw(); }
  /** Muda o tamanho de uma sala sem estragar as bordas. */
  function resize(room, w, h) { const now = room.map[0].length, edge = r => new Set(r.slice(1, -1)).size === 1 && r[0] === r.at(-1) && r[0] === r[1] ? r[0] : "."; room.map = room.map.map(r => w >= now ? r.slice(0, -1) + edge(r).repeat(w - now) + r.at(-1) : r.slice(0, w - 1) + r.at(-1)); const tall = room.map.length, blank = room.map[1][0] + ".".repeat(w - 2) + room.map[1].at(-1); room.map = h >= tall ? [...room.map.slice(0, -1), ...Array(h - tall).fill(blank.replace(/[1-9]/g, room.map[0][0])), room.map.at(-1)] : [...room.map.slice(0, h - 1), room.map.at(-1)]; }
  return { start, draw, paint, fit, resize, letterFor, get, set, doorNumber };
})();
