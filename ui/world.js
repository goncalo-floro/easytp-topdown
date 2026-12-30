"use strict";
// As regras do jogo, sem desenhar nada: quem anda por onde, o que se apanha, o que dizem as pessoas. Quem mostra isto é o play.js.
globalThis.World = (() => {
  /** O que cada letra do mapa quer dizer. As outras letras dizem-se em "legend". */
  const TILES = {
    ".": { ground: true }, " ": { ground: true }, "#": { solid: true, kind: "wall" }, "T": { solid: true, kind: "tree" }, "R": { solid: true, kind: "rock" }, "H": { solid: true, kind: "house" }, "~": { solid: true, kind: "water", low: true },
    ":": { ground: true, kind: "path" }, "=": { ground: true, kind: "bridge" }, ",": { ground: true, kind: "plants" }, "^": { ground: true, kind: "spikes" },
    "P": { thing: "start" }, "F": { thing: "end" }, "o": { thing: "coin" }, "h": { thing: "heart" }, "k": { thing: "key" }, "L": { thing: "lock" }, "c": { thing: "chest", holds: "5 coins" }, "b": { thing: "block" }, "_": { thing: "plate" }, "G": { thing: "gate" },
    "w": { thing: "enemy", enemy: "w" }, "e": { thing: "enemy", enemy: "e" }, "s": { thing: "enemy", enemy: "s" }
  };
  const ENEMIES = {
    w: { move: "wander", look: "slime", health: 2, speed: 1.4, damage: 1 }, // anda ao acaso
    e: { move: "chase", look: "bat", health: 1, speed: 2.3, damage: 1 }, // vai atrás de quem vê
    s: { move: "shoot", look: "plant", health: 3, speed: 0, damage: 1 } // fica quieto e dispara
  };
  const DIRS = { down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0] }, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const list = v => v === undefined || v === null || v === "" ? [] : Array.isArray(v) ? v : [v];
  /** "3 coins", "coins", "chave" ou "2 maçãs" → [quantos, o quê]. */
  const amount = text => { const m = /^\s*(\d+)\s+(.+?)\s*$/.exec(text); return m ? [+m[1], m[2] === "coin" ? "coins" : m[2] === "keys" ? "key" : m[2]] : [1, String(text).trim() === "coin" ? "coins" : String(text).trim()]; };
  /** "doing flor, has 2 rosa, not done cabra" → [{ not, verb, what, n }]. */
  const terms = text => list(text).join(",").split(",").map(t => t.trim()).filter(Boolean).map(t => { const not = /^(not|no)\s+/.test(t), rest = t.replace(/^(not|no)\s+/, ""), m = /^(has|doing|done|met|beat)\s*(.*)$/.exec(rest); if (!m) return { bad: t }; const [n, what] = amount(m[2]); return { not, verb: m[1], what, n }; });

  /** O que uma letra é nesta descrição: { thing, ...} ou { ground } ou { solid }. */
  function meaning(game, letter) {
    const own = game.legend?.[letter];
    if (own) {
      const { npc, sign, chest, item, enemy, lock, tile, ...rest } = own;
      if (npc !== undefined) return { thing: "npc", npc, ...rest }; if (sign !== undefined) return { thing: "sign", sign, ...rest }; if (chest !== undefined) return { thing: "chest", holds: chest, ...rest };
      if (item !== undefined) return { thing: "item", item, ...rest }; if (enemy !== undefined) return { thing: "enemy", enemy, ...rest }; if (lock !== undefined) return { thing: "lock", lock, ...rest }; if (tile !== undefined) return { ...rest, ...TILES[tile], custom: letter };
    }
    if (/^[1-9]$/.test(letter)) return { thing: "door", door: letter };
    return TILES[letter];
  }
  const enemyOf = (game, id) => { const own = game.enemies?.[id]; return { ...ENEMIES[own?.from ?? id] ?? ENEMIES.w, ...own }; };
  const at = (room, x, y) => room.map[y]?.[x];
  /** As portas: { "1": [{ room, cells: [[x, y]] }, { room, cells }] }. Letras iguais encostadas são a mesma porta. */
  function doors(game) {
    const out = {};
    for (const [id, room] of Object.entries(game.rooms)) {
      const seen = new Set();
      room.map.forEach((row, y) => [...row].forEach((c, x) => {
        if (!/[1-9]/.test(c) || game.legend?.[c] || seen.has(`${x},${y}`)) return; const cells = [], todo = [[x, y]]; seen.add(`${x},${y}`);
        while (todo.length) { const [a, b] = todo.pop(); cells.push([a, b]); for (const [u, v] of Object.values(DIRS)) { const k = `${a + u},${b + v}`; if (!seen.has(k) && at(room, a + u, b + v) === c) { seen.add(k); todo.push([a + u, b + v]); } } }
        (out[c] ??= []).push({ room: id, cells });
      }));
    }
    return out;
  }
  const other = (all, letter, room, x, y) => { const ends = all[letter] ?? [], mine = ends.findIndex(d => d.room === room && d.cells.some(([a, b]) => a === x && b === y)); return ends.length === 2 && mine >= 0 ? ends[1 - mine] : null; };
  const open = (game, c) => { const m = meaning(game, c); return Boolean(m) && !m.solid && !["npc", "sign", "chest", "lock", "gate", "block"].includes(m.thing); };
  /** Onde se aparece ao sair de uma porta: a casa livre ao lado, e para que lado se fica virado. */
  function landing(game, end) {
    const room = game.rooms[end.room], h = room.map.length, w = Math.max(...room.map.map(r => r.length));
    let best = null; for (const [x, y] of end.cells) for (const [dir, [u, v]] of Object.entries(DIRS)) { const c = at(room, x + u, y + v); const shut = ["lock", "gate"].includes(meaning(game, c)?.thing); if (c === undefined || /[1-9]/.test(c) || !shut && !open(game, c) || c === "^") continue; const score = (shut ? 5 : 0) + Math.abs(x + u - w / 2) / w + Math.abs(y + v - h / 2) / h + (["w", "e", "s"].includes(c) ? 2 : 0); if (!best || score < best.score) best = { x: x + u, y: y + v, dir, score }; }
    return best;
  }

  // ---------- as imagens ----------
  /** A ordem dos quadrados na imagem de um tema, da esquerda para a direita. */
  const ORDER = ["ground0", "ground1", "ground2", "ground3", "path", "bridge", "plants0", "plants1", "spikes", "water0", "water1", "shore", "wallTop", "wallFront", "tree", "rock", "roof", "roofEdge", "houseWall", "houseWindow", "door", "lock", "gate", "gateOpen", "plate", "plateDown", "block", "chest", "chestOpen", "sign", "end", "stairs"];
  const ROW = 8;
  const foesOf = game => new Set(Object.values(game.rooms).flatMap(r => r.map.flatMap(m => [...m])).map(c => meaning(game, c)).filter(m => m?.thing === "enemy").map(m => m.enemy));
  const scenesOf = game => new Set(Object.values(game.legend ?? {}).filter(d => d.sign !== undefined && d.look).map(d => d.look));
  /** Os nomes das imagens de um jogo, sem as desenhar. */
  const names = game => ["hero", "coin", "heart", "heartEmpty", "key", "arrow", "spit", "swing", ...new Set(Object.values(game.rooms).map(r => `tiles:${r.theme ?? "field"}`)), ...Object.keys(game.people ?? {}).map(i => `npc:${i}`), ...Object.keys(game.items ?? {}).map(i => `item:${i}`), ...[...foesOf(game)].map(i => `enemy:${i}`), ...[...scenesOf(game)].map(i => `scene:${i}`)];

  class Session {
    /** on(o que aconteceu, dados) serve para os sons, as conversas e os efeitos. saved é o que save() devolveu. */
    constructor(game, { saved, random = Math.random, on = () => {} } = {}) {
      Object.assign(this, { game, random, on, doors: doors(game), time: 0, talk: null, over: false, shake: 0 });
      const start = this.start(); this.state = { room: start.room, x: start.x, y: start.y, dir: "down", hearts: this.most, most: this.most, coins: 0, items: {}, quests: {}, gone: {}, met: {}, beat: {}, has: { sword: ["sword", "both"].includes(game.weapon ?? "sword"), bow: ["bow", "both"].includes(game.weapon) } };
      if (saved && game.rooms[saved.room]) Object.assign(this.state, structuredClone(saved));
      this.enter(this.state.room, this.state.x, this.state.y, this.state.dir);
    }
    get most() { return this.state?.most ?? clamp(this.game.hearts ?? 3, 1, 12); }
    start() { for (const [room, r] of Object.entries(this.game.rooms)) for (let y = 0; y < r.map.length; y++) { const x = r.map[y].indexOf("P"); if (x >= 0) return { room, x, y }; } return { room: Object.keys(this.game.rooms)[0], x: 1, y: 1 }; }
    save() { const { room, hearts, most, coins, items, quests, gone, met, beat, has } = this.state; return structuredClone({ room, ...this.from, hearts: Math.max(hearts, 1), most, coins, items, quests, gone, met, beat, has }); }
    key(x, y) { return `${this.state.room}:${x},${y}`; }

    /** Entra numa sala. O que já se apanhou ou abriu não volta. Os inimigos voltam, menos os chefes. */
    enter(id, x, y, dir) {
      const s = this.state; s.room = id; this.room = this.game.rooms[id]; this.w = Math.max(...this.room.map.map(r => r.length)); this.h = this.room.map.length; this.from = { x, y, dir }; this.things = []; this.shots = []; this.cells = [];
      this.hero = { x, y, dir, vx: 0, vy: 0, moving: false, hurt: 0, swing: 0, cool: 0, push: 0, kx: 0, ky: 0 }; this.away = false;
      for (let b = 0; b < this.h; b++) { this.cells.push([]); for (let a = 0; a < this.w; a++) {
        const letter = at(this.room, a, b) ?? "#", m = meaning(this.game, letter) ?? {}; this.cells[b][a] = m.thing ? { ground: true } : m; if (!m.thing || m.thing === "start") continue;
        if (s.gone[this.key(a, b)] && !["chest", "gate"].includes(m.thing)) continue; const t = { ...m, letter, id: `${a},${b}`, x: a, y: b, hx: a, hy: b };
        if (m.thing === "enemy") { const e = enemyOf(this.game, m.enemy); Object.assign(t, { ...e, thing: "enemy", kind: m.enemy, life: e.health, full: e.health, hurt: 0, wait: .4 + this.random() * 1.4, vx: 0, vy: 0, size: e.size ?? (e.boss ? 2 : 1) }); if (t.size > 1) { t.x += (t.size - 1) / 2; t.y += (t.size - 1) / 2; } }
        if (["chest", "gate"].includes(m.thing)) t.opened = Boolean(s.gone[this.key(a, b)]); this.things.push(t); } }
      const shut = this.things.find(t => ["lock", "gate"].includes(t.thing) && !t.opened && t.x === Math.round(x) && t.y === Math.round(y)); if (shut) { s.gone[this.key(shut.x, shut.y)] = 1; if (shut.thing === "gate") shut.opened = true; else this.things = this.things.filter(t => t !== shut); } // quem vem do outro lado não fica preso
      this.stops = null; this.settle(); this.on("room", { id, title: this.room.title });
    }
    solidAt(x, y, who) { const c = this.cells[y]?.[x]; if (!c || c.solid && !(who?.flies && c.low)) return true; return Boolean(this.standing().get(y * this.w + x)?.some(t => t !== who && this.blocks(t, who))); }
    /** O que pode tapar o caminho, por sítio: assim uma sala com milhares de coisas anda tão depressa como uma pequena. */
    standing() {
      if (this.stops?.of === this.things) return this.stops; const map = new Map(); map.of = this.things;
      for (const t of this.things) if (["npc", "sign", "chest", "lock", "block", "gate", "door"].includes(t.thing)) { const k = Math.round(t.y) * this.w + Math.round(t.x); map.has(k) ? map.get(k).push(t) : map.set(k, [t]); } return this.stops = map;
    }
    blocks(t, who) { return ["npc", "sign", "chest", "lock", "block"].includes(t.thing) || t.thing === "gate" && !t.opened || who?.thing === "enemy" && t.thing === "door"; }
    /** Se uma caixa com o centro em x, y (e meia largura r) cabe ali. */
    fits(x, y, r, who) { const e = .001; for (const [a, b] of [[x - r, y - r * .6], [x + r - e, y - r * .6], [x - r, y + r - e], [x + r - e, y + r - e], ...(r > .5 ? [[x, y - r * .6], [x, y + r - e], [x - r, y], [x + r - e, y], [x, y]] : [])]) if (this.solidAt(Math.round(a), Math.round(b), who)) return false; return true; }
    move(who, dx, dy, r) {
      let moved = false; const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / .2));
      for (let i = 0; i < steps; i++) { if (dx && this.fits(who.x + dx / steps, who.y, r, who)) { who.x += dx / steps; moved = true; } if (dy && this.fits(who.x, who.y + dy / steps, r, who)) { who.y += dy / steps; moved = true; } }
      return moved;
    }

    // ---------- uma imagem do jogo ----------
    /** pad: { x, y, act, shoot } com act e shoot verdadeiros só na imagem em que se carrega. */
    step(dt, pad = {}) {
      if (this.over) return; this.time += dt; this.shake = Math.max(0, this.shake - dt); if (this.talk) { if (pad.act) this.next(); return; }
      const h = this.hero, s = this.state, speed = (this.game.speed ?? 4.5) * (s.has.boots ? 1.35 : 1), len = Math.hypot(pad.x ?? 0, pad.y ?? 0); h.hurt = Math.max(0, h.hurt - dt); h.swing = Math.max(0, h.swing - dt); h.cool = Math.max(0, h.cool - dt);
      let dx = len > .2 ? pad.x / Math.max(1, len) : 0, dy = len > .2 ? pad.y / Math.max(1, len) : 0; h.moving = Boolean(dx || dy);
      if (h.moving && !h.swing) h.dir = Math.abs(dx) > Math.abs(dy) + .01 ? dx < 0 ? "left" : "right" : Math.abs(dy) > Math.abs(dx) + .01 ? dy < 0 ? "up" : "down" : h.dir;
      if (h.swing > .1) dx = dy = 0; const goX = dx * speed * dt + h.kx * dt, goY = dy * speed * dt + h.ky * dt; h.kx *= Math.max(0, 1 - 9 * dt); h.ky *= Math.max(0, 1 - 9 * dt);
      const ox = h.x, oy = h.y; this.move(h, goX, goY, .3); const stuck = h.moving && Math.hypot(h.x - ox, h.y - oy) < Math.hypot(goX, goY) * .3;
      if (stuck) { // encostado a uma esquina, escorrega para a abertura
        const cx = Math.round(h.x), cy = Math.round(h.y), slide = speed * dt * .8;
        if (dx && !dy && !this.solidAt(cx + Math.sign(dx), cy, h) && Math.abs(h.y - cy) > .02) this.move(h, 0, clamp(cy - h.y, -slide, slide), .3); if (dy && !dx && !this.solidAt(cx, cy + Math.sign(dy), h) && Math.abs(h.x - cx) > .02) this.move(h, clamp(cx - h.x, -slide, slide), 0, .3);
      }
      this.push(stuck, dt); if (pad.act) this.act(); if (pad.shoot) this.shoot(); this.touch(); this.live(dt); this.fly(dt); this.settle();
    }
    front(d = .8) { const [u, v] = DIRS[this.hero.dir]; return [this.hero.x + u * d, this.hero.y + v * d]; }
    push(stuck, dt) {
      const h = this.hero, [fx, fy] = this.front(), t = stuck && this.things.find(t => t.thing === "block" && Math.round(t.x) === Math.round(fx) && Math.round(t.y) === Math.round(fy)); if (!t) { h.push = 0; return; }
      if ((h.push += dt) < .25) return; h.push = 0; const [u, v] = DIRS[h.dir], x = Math.round(t.x) + u, y = Math.round(t.y) + v; if (this.solidAt(x, y, t) || this.things.some(o => ["door", "end"].includes(o.thing) && o.x === x && o.y === y)) return; t.x = x; t.y = y; this.stops = null; this.on("push", t);
    }
    /** O botão: fala, abre ou, se não houver nada à frente, ataca. */
    act() {
      const h = this.hero, near = this.things.filter(t => ["npc", "sign", "chest", "lock"].includes(t.thing) && !(t.thing === "chest" && t.opened)).map(t => { const [x, y] = this.front(.75); return [t, Math.hypot(t.x - x, t.y - y)]; }).filter(([, d]) => d < .75).sort((a, b) => a[1] - b[1])[0]?.[0];
      if (near?.thing === "npc") return this.meet(near); if (near?.thing === "sign") return this.say([near.sign].flat()); if (near?.thing === "chest") return this.unpack(near); if (near?.thing === "lock") return this.unlock(near);
      if (this.state.has.sword && !h.cool) { h.swing = .22; h.cool = .32; this.on("swing"); const [x, y] = this.front(.95); for (const t of this.things) if (t.thing === "enemy" && Math.hypot(t.x - x, t.y - y) < .55 + t.size * .32) this.strike(t, 1, DIRS[h.dir]); for (const p of this.shots) if (p.foe && Math.hypot(p.x - x, p.y - y) < .8) p.gone = true; }
    }
    shoot() { const h = this.hero; if (!this.state.has.bow || h.cool) return; h.cool = .4; const [u, v] = DIRS[h.dir]; this.shots.push({ x: h.x + u * .5, y: h.y + v * .5, vx: u * 9, vy: v * 9, dir: h.dir, life: 1 }); this.on("shoot"); }
    strike(t, n, [u, v]) { if (t.hurt > 0) return; t.life -= n; t.hurt = .3; if (!t.boss) { t.kx = u * 7; t.ky = v * 7; } this.on("hit", t); if (t.life <= 0) this.beat(t); }
    beat(t) {
      const s = this.state; t.gone = true; if (t.boss) s.gone[`${s.room}:${t.id}`] = 1; s.beat[t.kind] = (s.beat[t.kind] ?? 0) + 1; this.on("beat", t);
      const drop = t.drops ?? (this.random() < .3 ? this.random() < .5 && s.hearts < this.most ? "heart" : "coins" : ""); if (drop) { const [n, what] = amount(drop), x = t.x, y = t.y, spot = this.solidAt(Math.round(x), Math.round(y), t) ? [t.hx, t.hy] : [x, y], known = { coins: "coin", heart: "heart", key: "key" }[what]; this.things.push({ thing: known ?? "item", item: what, n, id: "", x: spot[0], y: spot[1], drop: true }); }
    }
    harm(n, from) {
      const h = this.hero, s = this.state; if (h.hurt || this.over) return; s.hearts -= n; h.hurt = 1; this.shake = .25; if (from) { const d = Math.hypot(h.x - from.x, h.y - from.y) || 1; h.kx = (h.x - from.x) / d * 7; h.ky = (h.y - from.y) / d * 7; }
      this.on("hurt"); if (s.hearts <= 0) { this.on("lose"); s.hearts = this.most; const { x, y, dir } = this.from; this.enter(s.room, x, y, dir); this.hero.hurt = 1.5; }
    }
    /** O que se apanha, pisa ou atravessa. */
    touch() {
      const h = this.hero, s = this.state, cell = this.cells[Math.round(h.y)]?.[Math.round(h.x)]; if (cell?.kind === "spikes") this.harm(1); let door = false;
      for (const t of this.things) {
        if (t.gone) continue; const d = Math.hypot(t.x - h.x, t.y - h.y);
        if (["coin", "heart", "key", "item"].includes(t.thing) && d < .65) { if (t.thing === "heart" && s.hearts >= this.most) continue; t.gone = true; if (t.id) s.gone[this.key(t.hx, t.hy)] = 1; this.give(`${t.n ?? 1} ${{ coin: "coins", heart: "heart", key: "key" }[t.thing] ?? t.item}`, t); }
        else if (t.thing === "lock" && d < 1.05 && h.moving && this.can(t)) this.unlock(t);
        else if (t.thing === "door" && Math.round(h.x) === t.x && Math.round(h.y) === t.y) { door = true; if (!this.away) continue; const end = other(this.doors, t.door, s.room, t.x, t.y), to = end && landing(this.game, end); if (!to) continue; this.on("door", { from: s.room, to: end.room }); this.enter(end.room, to.x, to.y, to.dir); return; }
        else if (t.thing === "end" && d < .6) { const goal = this.game.end ?? {}; if (this.holds(goal.if)) return this.win(); if (!t.told) { t.told = true; this.say([goal.not ?? this.word("shut")]); } }
        else if (t.thing === "end" && d > 1.2) t.told = false;
      }
      if (!door) this.away = true; this.things = this.things.filter(t => !t.gone);
    }
    win() { this.over = true; this.on("win", { text: this.game.end?.text }); }
    word(id) { return (Session.WORDS[this.game.language] ?? Session.WORDS.en)[id]; }

    // ---------- o que se tem ----------
    has(what) { return what === "coins" ? this.state.coins : this.state.items[what] ?? 0; }
    holds(text) {
      return terms(text).every(({ not, verb, what, n }) => { const s = this.state, yes = verb === "has" ? this.has(what) >= n : verb === "doing" ? s.quests[what] === "doing" : verb === "done" ? s.quests[what] === "done" : verb === "met" ? Boolean(s.met[what]) : verb === "beat" ? (s.beat[what] ?? 0) >= n : false; return not ? !yes : yes; });
    }
    give(text, from) {
      for (const one of list(text)) {
        const [n, what] = amount(one), s = this.state, item = this.game.items?.[what]; if (what === "coins") s.coins += n; else if (what === "heart") s.hearts = Math.min(this.most, s.hearts + n);
        else { s.items[what] = (s.items[what] ?? 0) + n; const power = item?.gives; if (["sword", "bow", "boots"].includes(power)) s.has[power] = true; if (power === "heart") { s.most = this.most + 1; s.hearts = s.most; } }
        this.on("give", { what, n, item, from });
      }
    }
    take(text) { for (const one of list(text)) { const [n, what] = amount(one), s = this.state; if (what === "coins") s.coins = Math.max(0, s.coins - n); else { s.items[what] = (s.items[what] ?? 0) - n; if (s.items[what] <= 0) delete s.items[what]; } } }
    can(t) { return this.has(amount(t.lock ?? "key")[1]) >= amount(t.lock ?? "key")[0]; }
    unlock(t) { const need = t.lock ?? "key"; if (!this.can(t)) return this.say([t.text ?? this.word("locked")]); if (t.keep !== true) this.take(need); t.gone = true; this.state.gone[this.key(t.hx, t.hy)] = 1; this.things = this.things.filter(o => o !== t); this.on("unlock", t); }
    unpack(t) { t.opened = true; this.state.gone[this.key(t.hx, t.hy)] = 1; this.on("chest", t); this.give(t.holds, t); if (t.text) this.say(list(t.text)); }

    // ---------- conversas ----------
    /** A primeira fala cuja condição se cumpre. */
    meet(t) {
      const who = this.game.people?.[t.npc] ?? {}, h = this.hero; t.face = Math.abs(h.x - t.x) > Math.abs(h.y - t.y) ? h.x < t.x ? "left" : "right" : h.y < t.y ? "up" : "down";
      const says = list(who.says).map(s => typeof s === "string" ? { text: s } : s), mark = s => `${t.npc}#${says.indexOf(s)}`, right = says.filter(s => this.holds(s.if)), entry = right.find(s => !s.give || s.again || !this.state.met[mark(s)]); this.on("meet", t);
      if (entry) this.run(entry, t, mark(entry)); else if (right.length) this.run({ text: right.at(-1).text }, t); this.state.met[t.npc] = 1; // o que se dá, dá-se uma vez. Depois vale a fala seguinte
    }
    run(entry, who, mark = "") { const pages = list(entry.text); if (pages.length || entry.ask) this.talk = { who, mark, pages: pages.length ? pages : [""], page: 0, entry, choice: 0, options: entry.ask ? Object.keys(entry.ask) : [] }; else this.after(entry, who, mark); this.on("talk", this.talk); }
    say(pages) { this.run({ text: pages }, null); }
    get asking() { const t = this.talk; return Boolean(t && t.options.length && t.page === t.pages.length - 1); }
    next(choice) {
      const t = this.talk; if (!t) return; if (t.page < t.pages.length - 1) { t.page++; this.on("talk", t); return; }
      const picked = this.asking ? t.entry.ask[t.options[choice ?? t.choice]] : null; this.talk = null; this.after(t.entry, t.who, t.mark); if (picked && !this.over) this.run(typeof picked === "string" ? { text: picked } : picked, t.who, `${t.mark}/${t.options[choice ?? t.choice]}`); if (!this.talk) this.on("quiet");
    }
    after(e, who, mark) {
      const s = this.state, first = !e.give || e.again || !mark || !s.met[mark]; if (e.take && first) this.take(e.take); if (e.give && first) { if (mark) s.met[mark] = 1; this.give(e.give, who); } if (e.heal) { s.hearts = this.most; this.on("heal"); }
      if (e.start && !s.quests[e.start]) { s.quests[e.start] = "doing"; this.on("quest", { id: e.start, now: "doing" }); } if (e.done && s.quests[e.done] !== "done") { s.quests[e.done] = "done"; this.on("quest", { id: e.done, now: "done" }); }
      if (e.leave && who) { who.gone = true; s.gone[this.key(who.hx, who.hy)] = 1; this.things = this.things.filter(t => t !== who); } if (e.end) this.win();
    }

    // ---------- inimigos, tiros e portões ----------
    live(dt) {
      const h = this.hero;
      for (const t of this.things) {
        if (t.thing !== "enemy") continue; t.hurt = Math.max(0, t.hurt - dt); const r = t.size > 1 ? .8 : .3, dx = h.x - t.x, dy = h.y - t.y, d = Math.hypot(dx, dy) || 1; t.flies = t.look === "bat" || t.look === "ghost";
        if (t.kx || t.ky) { this.move(t, (t.kx ?? 0) * dt, (t.ky ?? 0) * dt, r); t.kx *= Math.max(0, 1 - 9 * dt); t.ky *= Math.max(0, 1 - 9 * dt); if (Math.hypot(t.kx, t.ky) < .3) t.kx = t.ky = 0; }
        const sees = d < (t.sight ?? 6); t.wait -= dt; if (t.move === "chase" && sees) { t.vx = dx / d; t.vy = dy / d; } else if (t.wait <= 0 && t.move !== "shoot") { t.wait = .6 + this.random() * 1.4; const [u, v] = [...Object.values(DIRS), [0, 0]][this.random() * 5 | 0]; t.vx = u * .7; t.vy = v * .7; }
        if (t.speed && !t.hurt && !this.move(t, t.vx * t.speed * dt, t.vy * t.speed * dt, r)) t.wait = Math.min(t.wait, .1); if (t.vx) t.left = t.vx < 0;
        if ((t.move === "shoot" || t.shoots) && sees && (t.reload = (t.reload ?? 1.2) - dt) <= 0) { t.reload = t.every ?? 1.8; for (const a of t.boss ? [-.4, 0, .4] : [0]) { const g = Math.atan2(dy, dx) + a; this.shots.push({ x: t.x, y: t.y, vx: Math.cos(g) * 4, vy: Math.sin(g) * 4, foe: t, life: 3 }); } this.on("spit", t); }
        if (d < .35 + t.size * .3 && !t.hurt) { this.harm(t.damage ?? 1, t); if (this.hero !== h) return; }
      }
    }
    fly(dt) {
      const h = this.hero; for (const p of this.shots) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; const c = this.cells[Math.round(p.y)]?.[Math.round(p.x)]; if (p.life <= 0 || !c || c.solid && !c.low || this.standing().get(Math.round(p.y) * this.w + Math.round(p.x))?.some(t => t !== p.foe && this.blocks(t))) { p.gone = true; continue; }
        if (p.foe) { if (Math.hypot(p.x - h.x, p.y - h.y) < .45) { p.gone = true; this.harm(p.foe.damage ?? 1, p); if (this.hero !== h) return; } } else { const t = this.things.find(t => t.thing === "enemy" && Math.hypot(t.x - p.x, t.y - p.y) < .3 + t.size * .3); if (t) { p.gone = true; this.strike(t, 1, [Math.sign(p.vx), Math.sign(p.vy)]); } } }
      this.shots = this.shots.filter(p => !p.gone); this.things = this.things.filter(t => !t.gone);
    }
    /** Os portões de uma sala abrem com todas as placas carregadas. Sem placas, abrem quando não houver inimigos. */
    settle() {
      const plates = this.things.filter(t => t.thing === "plate"), gates = this.things.filter(t => t.thing === "gate" && !t.opened), h = this.hero;
      for (const p of plates) { const was = p.down; p.down = this.things.some(t => ["block", "enemy"].includes(t.thing) && Math.round(t.x) === p.x && Math.round(t.y) === p.y) || Math.round(h.x) === p.x && Math.round(h.y) === p.y; if (p.down && !was) this.on("plate", p); }
      if (!gates.length || !(plates.length ? plates.every(p => p.down) : !this.things.some(t => t.thing === "enemy"))) return; for (const g of gates) { g.opened = true; this.state.gone[this.key(g.x, g.y)] = 1; } this.on("gate", gates[0]);
    }
  }
  Session.WORDS = {
    pt: { locked: "Está trancada. Falta a chave.", shut: "Ainda falta fazer qualquer coisa.", start: "Começar", go: "Continuar", again: "Jogar outra vez", win: "Conseguiste!", pause: "Pausa", restart: "Começar do início", quests: "Missões", none: "Ainda não tens missões.", new: "Missão nova", done: "Missão feita", got: "Apanhaste", act: "Falar, abrir e atacar", shoot: "Disparar", keys: "Setas ou WASD para andar, Espaço para falar, abrir e atacar", bow: "X para disparar" },
    en: { locked: "It's locked. You need the key.", shut: "There's still something left to do.", start: "Start", go: "Continue", again: "Play again", win: "You did it!", pause: "Paused", restart: "Start over", quests: "Quests", none: "You have no quests yet.", new: "New quest", done: "Quest complete", got: "You got", act: "Talk, open and attack", shoot: "Shoot", keys: "Arrows or WASD to walk, Space to talk, open and attack", bow: "X to shoot" },
    es: { locked: "Está cerrada. Falta la llave.", shut: "Todavía queda algo por hacer.", start: "Empezar", go: "Continuar", again: "Jugar otra vez", win: "¡Lo conseguiste!", pause: "Pausa", restart: "Empezar de nuevo", quests: "Misiones", none: "Aún no tienes misiones.", new: "Misión nueva", done: "Misión cumplida", got: "Has conseguido", act: "Hablar, abrir y atacar", shoot: "Disparar", keys: "Flechas o WASD para andar, Espacio para hablar, abrir y atacar", bow: "X para disparar" },
    fr: { locked: "C'est fermé. Il te faut la clé.", shut: "Il reste quelque chose à faire.", start: "Commencer", go: "Continuer", again: "Rejouer", win: "Tu as réussi !", pause: "Pause", restart: "Recommencer", quests: "Quêtes", none: "Tu n'as pas encore de quête.", new: "Nouvelle quête", done: "Quête accomplie", got: "Tu as obtenu", act: "Parler, ouvrir et attaquer", shoot: "Tirer", keys: "Flèches ou WASD pour marcher, Espace pour parler, ouvrir et attaquer", bow: "X pour tirer" },
    de: { locked: "Verschlossen. Dir fehlt der Schlüssel.", shut: "Es gibt noch etwas zu tun.", start: "Start", go: "Weiter", again: "Noch einmal spielen", win: "Geschafft!", pause: "Pause", restart: "Von vorn beginnen", quests: "Aufgaben", none: "Du hast noch keine Aufgaben.", new: "Neue Aufgabe", done: "Aufgabe erledigt", got: "Du hast bekommen", act: "Reden, öffnen und angreifen", shoot: "Schießen", keys: "Pfeile oder WASD zum Gehen, Leertaste zum Reden, Öffnen und Angreifen", bow: "X zum Schießen" }
  };
  return { ORDER, ROW, names, foesOf, scenesOf, TILES, ENEMIES, DIRS, Session, meaning, enemyOf, doors, other, landing, terms, amount, list, open, at };
})();
