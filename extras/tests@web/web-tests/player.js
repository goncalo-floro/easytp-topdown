"use strict";
// Um jogador automático: joga do princípio ao fim só com os comandos de uma pessoa. Serve para provar que o jogo se acaba, e para o filmar.
globalThis.Player = (() => {
  const { DIRS } = World, DT = 1 / 30, seeded = seed => () => { seed = seed * 1664525 + 1013904223 >>> 0; return seed / 2 ** 32; };
  /** O que ele faria a seguir, um passo de cada vez: [x, y, falar ou atacar, disparar]. */
  function* mind(game, s, limit = 900) {
  const visits = {}, told = {}, tries = new Map(), cell = v => Math.round(v), here = () => [cell(s.hero.x), cell(s.hero.y)], k = (x, y) => `${x},${y}`; let brave = false;
  function* step(x = 0, y = 0, a = false, b = false) { yield [+x.toFixed(3), +y.toFixed(3), a, b]; return !s.over; }
  const danger = (x, y) => s.cells[y]?.[x]?.kind === "spikes" && !brave;
  function route(goal, avoid = () => false) { const [sx, sy] = here(), from = new Map([[k(sx, sy), null]]), todo = [[sx, sy]]; while (todo.length) { const [x, y] = todo.shift(); if (goal(x, y) && !(x === sx && y === sy && avoid(x, y))) { const path = []; for (let c = k(x, y); from.get(c); c = from.get(c)) path.unshift(c.split(",").map(Number)); return path; } for (const [u, v] of Object.values(DIRS)) { const a = x + u, b = y + v; if (from.has(k(a, b)) || s.solidAt(a, b, s.hero) || danger(a, b) && !goal(a, b) || avoid(a, b) && !goal(a, b)) continue; from.set(k(a, b), k(x, y)); todo.push([a, b]); } } return null; }
  const isDoor = (x, y) => s.things.some(t => t.thing === "door" && t.x === x && t.y === y);
  function* go(path) { const room = s.state.room, bag = JSON.stringify(s.state.items); for (const [x, y] of path) for (let i = 0; Math.hypot(s.hero.x - x, s.hero.y - y) > .12; i++) { if (i > 90 || s.over || s.state.room !== room) return false; if (s.talk) { (yield* step(0, 0, true)); continue; } const foe = s.things.find(t => t.thing === "enemy" && Math.hypot(t.x - s.hero.x, t.y - s.hero.y) < 1.5); if (foe && (tries.get(foe) ?? 0) < 8 && (yield* fight(foe))) continue; const dx = x - s.hero.x, dy = y - s.hero.y; Math.abs(dx) > .1 ? (yield* step(Math.sign(dx) * Math.min(1, Math.abs(dx) * 6), 0)) : (yield* step(0, Math.sign(dy) * Math.min(1, Math.abs(dy) * 6))); } return true; }
  function* fight(t) { if (!s.state.has.sword && !s.state.has.bow) return false; tries.set(t, (tries.get(t) ?? 0) + 1); const dx = t.x - s.hero.x, dy = t.y - s.hero.y, side = Math.abs(dx) > Math.abs(dy); (yield* step(side ? Math.sign(dx) : 0, side ? 0 : Math.sign(dy))); (yield* step(0, 0, s.state.has.sword, !s.state.has.sword)); for (let i = 0; i < 9 && !s.over; i++) (yield* step()); return true; }
  function* face(x, y) { const [a, b] = here(), dx = x - a, dy = y - b; for (let i = 0; i < 3; i++) (yield* step(Math.sign(dx) * .5, Math.sign(dy) * .5)); };
  const beside = t => (x, y) => Math.abs(x - cell(t.x)) + Math.abs(y - cell(t.y)) === 1 && !isDoor(x, y); // em cima de uma porta não se pára
  /** Empurra os blocos para as placas: procura entre as posições todas de quem empurra e dos blocos. */
  function puzzle() {
    const plates = s.things.filter(t => t.thing === "plate").map(t => k(t.x, t.y)), blocks = s.things.filter(t => t.thing === "block"), free = (x, y) => !s.solidAt(x, y, blocks[0]) || blocks.some(b => b.x === x && b.y === y), start = [here(), blocks.map(b => k(cell(b.x), cell(b.y))).sort()], id = ([p, b]) => `${p}|${b}`, from = new Map([[id(start), null]]), todo = [start];
    while (todo.length && from.size < 60000) { const now = todo.shift(), [[x, y], bs] = now; if (plates.every(p => bs.includes(p) || p === k(x, y))) { const moves = []; for (let c = now; from.get(id(c)); c = from.get(id(c))[0]) moves.unshift(from.get(id(c))[1]); return moves; } for (const dir of Object.keys(DIRS)) { const [u, v] = DIRS[dir], a = x + u, b = y + v; let next = bs; if (!free(a, b) || danger(a, b) || isDoor(a, b)) continue; if (bs.includes(k(a, b))) { const c = a + u, d = b + v; if (bs.includes(k(c, d)) || !free(c, d) || isDoor(c, d)) continue; next = bs.map(z => z === k(a, b) ? k(c, d) : z).sort(); } const to = [[a, b], next]; if (from.has(id(to))) continue; from.set(id(to), [now, dir]); todo.push(to); } } return null;
  }
  function* push(moves) { for (const dir of moves) { const [u, v] = DIRS[dir], [x, y] = here(), tx = x + u, ty = y + v; for (let i = 0; Math.hypot(s.hero.x - tx, s.hero.y - ty) > .1; i++) { if (i > 150 || s.over) return; const dx = tx - s.hero.x, dy = ty - s.hero.y; u ? Math.abs(dy) > .08 ? (yield* step(0, Math.sign(dy) * .5)) : (yield* step(Math.sign(dx) * Math.min(1, Math.abs(dx) * 6), 0)) : Math.abs(dx) > .08 ? (yield* step(Math.sign(dx) * .5, 0)) : (yield* step(0, Math.sign(dy) * Math.min(1, Math.abs(dy) * 6))); } } }
  visits[s.state.room] = 1; let room = s.state.room;
  while (!s.over && s.time < limit) {
    if (s.state.room !== room) { room = s.state.room; visits[room] = (visits[room] ?? 0) + 1; } const t0 = s.time; if (s.talk) { (yield* step(0, 0, true)); continue; }
    const bag = JSON.stringify([s.state.items, s.state.quests]), jobs = [];
    for (const t of s.things) { if (["coin", "key", "item"].includes(t.thing)) jobs.push([1, t, (x, y) => x === cell(t.x) && y === cell(t.y)]); if (t.thing === "chest" && !t.opened || t.thing === "lock" && s.can(t)) jobs.push([2, t, beside(t)]); if (t.thing === "npc" && (told[t.npc + bag] ?? 0) < 2) jobs.push([3, t, beside(t)]); if (t.thing === "end" && s.holds(game.end?.if)) jobs.push([0, t, (x, y) => x === t.x && y === t.y]); if (t.thing === "enemy" && (t.boss || s.things.some(g => g.thing === "gate" && !g.opened) && !s.things.some(p => p.thing === "plate"))) jobs.push([4, t, (x, y) => Math.hypot(x - t.x, y - t.y) < (s.state.has.sword ? 1.3 : 5)]); }
    let did = false; brave = false; if (!jobs.some(([, , goal]) => route(goal, isDoor))) brave = true; // só pisa espinhos se não houver mais nada
    for (const [, t, goal] of jobs.sort((a, b) => a[0] - b[0])) { const path = route(goal, isDoor); if (!path) continue; if (!(yield* go(path))) { did = s.time > t0; break; } did = true; if (["chest", "npc", "lock"].includes(t.thing)) { (yield* face(cell(t.x), cell(t.y))); if (t.thing === "npc") told[t.npc + bag] = (told[t.npc + bag] ?? 0) + 1; // duas vezes, que a segunda conversa pode ser outra
      (yield* step(0, 0, true)); for (let i = 0; s.talk && i < 40; i++) (yield* step(0, 0, i % 2 === 0)); } else if (t.thing === "enemy") (yield* fight(t)); (yield* step()); break; }
    if (did) continue; if (s.things.some(t => t.thing === "gate" && !t.opened) && s.things.some(t => t.thing === "plate")) { const moves = puzzle(); if (moves?.length) { (yield* push(moves)); (yield* step()); if (s.time > t0) continue; } }
    const ways = s.things.filter(t => t.thing === "door").map(t => [t, visits[World.other(s.doors, t.door, room, t.x, t.y).room] ?? 0]).sort((a, b) => a[1] - b[1] || s.random() - .5); let went = false; for (const [t] of ways) { const path = route((x, y) => x === t.x && y === t.y, (x, y) => isDoor(x, y)); if (!path) continue; (yield* go(path)); for (let i = 0; i < 20 && s.state.room === room && !s.over; i++) (yield* step(Math.sign(t.x - s.hero.x) * .5, Math.sign(t.y - s.hero.y) * .5)); if (s.state.room === room) { const back = route(beside(t), isDoor); if (back) (yield* go(back)); } went = true; break; }
    if (!went || s.time === t0) (yield* step((s.random() - .5) * 2, (s.random() - .5) * 2));
  }
  }
  /** Joga tudo de seguida, sem desenhar nada. Tem vidas de sobra: o que se quer saber é se há caminho. */
  function play(game, { seed = 1, limit = 900 } = {}) {
    const log = [], tape = [], s = new World.Session(game, { random: seeded(seed), on: (what, d) => log.push(what === "door" ? `${d.from}>${d.to}` : what) }); s.state.most = s.state.hearts = 60;
    for (const [x, y, act, shoot] of mind(game, s, limit)) { tape.push([x, y, act, shoot]); s.step(DT, { x, y, act, shoot }); }
    return { won: s.over, time: Math.round(s.time), log, tape, session: s };
  }
  /** Para os testes: true, ou um texto a dizer onde ficou preso. */
  const finishes = game => { for (const seed of [1, 2, 3]) if (play(game, { seed }).won) return true; const s = play(game).session; throw new Error(`${s.state.room}: ${JSON.stringify(s.state.items)}`); };
  /** O jogador automático no jogo que está no ecrã, tão depressa quanto der. O relógio do ecrã fica parado até free(). */
  function hands(running) { const s = running.session, next = mind(s.game, s), most = s.state.hearts; s.step = () => {}; return { s, move() { s.state.hearts = most; const n = next.next(); if (n.done) return false; const [x, y, act, shoot] = n.value; World.Session.prototype.step.call(s, DT, { x, y, act, shoot }); return !s.over; }, free() { delete s.step; } }; }
  const progress = s => { const { room, coins, items, quests, gone } = s.save(); return JSON.stringify({ room, coins, items, quests, gone }); };
  /** Joga até ter alguma coisa que valha a pena guardar, e pára o jogo nessa altura. */
  function some(running) { const h = hands(running), s = h.s, room = s.state.room; for (let i = 0; i < 27000 && !s.over; i++) { if (!s.talk && Object.keys(s.state.gone).length && (s.state.room !== room || i > 9000 || Object.keys(s.game.rooms).length < 2)) break; h.move(); } h.free(); if (s.over) running.begin(); running.pause(); sessionStorage.setItem("player-kept", progress(running.session)); return true; }
  /** Depois de abrir outra vez: está tudo como ficou? */
  function kept(running) { const was = sessionStorage.getItem("player-kept"), now = progress(running.session); if (was !== now) throw new Error(`${was} / ${now}`); return true; }
  /** Cada porta trancada: sem o que pede não abre e diz porquê, e com isso abre. */
  function locks(running) {
    const s = running.session, game = s.game, step = World.Session.prototype.step; let n = 0; s.step = () => {};
    for (const [room, r] of Object.entries(game.rooms)) for (let y = 0; y < r.map.length; y++) for (let x = 0; x < r.map[y].length; x++) {
      if (World.meaning(game, r.map[y][x])?.thing !== "lock") continue; const side = Object.entries(World.DIRS).find(([, [u, v]]) => { const c = r.map[y - v]?.[x - u]; return c !== undefined && !/[1-9]/.test(c) && World.open(game, c) && ["start", undefined].includes(World.meaning(game, c).thing); }); if (!side) continue; const [dir, [u, v]] = side, there = () => s.things.find(t => t.thing === "lock" && t.hx === x && t.hy === y), push = act => { for (let i = 0; i < 12; i++) step.call(s, DT, { x: u, y: v, act: act && i === 6, shoot: false }); };
      s.state.gone = {}; s.state.items = {}; s.state.coins = 0; s.talk = null; s.enter(room, x - u, y - v, dir); s.things = s.things.filter(t => t.thing !== "enemy"); s.shots = []; s.state.hearts = s.state.most; const t = there(); if (!t) throw new Error(`${room} ${x},${y}: não há porta`); push(true); if (!there()) throw new Error(`${room} ${x},${y}: abriu sem nada`); if (!s.talk) throw new Error(`${room} ${x},${y}: não diz o que falta`); s.talk = null;
      const [many, what] = World.amount(t.lock ?? "key"); if (what === "coins") s.state.coins = many; else s.state.items[what] = many; push(true); if (there()) throw new Error(`${room} ${x},${y}: não abre com ${many} ${what}`); n++;
    }
    delete s.step; return true;
  }
  /** Joga até ao ecrã do fim. */
  async function end(running) { for (let n = 0; n < 4; n++) { const h = hands(running); for (let i = 0; i < 27000 && !h.s.over; i++) h.move(); h.free(); if (h.s.over) return new Promise(done => setTimeout(() => done(true), 700)); running.begin(); } throw new Error("Não acaba"); }
  /** Mostra o jogo a ser jogado: uns segundos em cada sala nova, saltando o caminho entre elas, e o fim. running é o que Play.open devolve. */
  async function film(running, { each = 4.5, rooms = 4, end = 2.5 } = {}) {
    const s = running.session, real = s.step.bind(s), next = mind(s.game, s), seen = new Set(), most = s.state.hearts; let quiet = 0, spare = 0, held = [0, 0, false, false];
    const move = () => { s.state.hearts = most; const n = next.next(); if (n.done) return false; held = n.value; real(DT, { x: held[0], y: held[1], act: held[2], shoot: held[3] }); return !s.over; }, wait = ms => new Promise(r => setTimeout(r, ms)), talk = document.querySelector(".td-talk");
    const slow = () => { if (s.talk && quiet++ < 45) return real(DT, { x: 0, y: 0 }); quiet = 0; const was = s.talk; move(); if (was && !s.talk && talk) talk.hidden = true; };
    try {
      for (let n = 0; n < rooms && !s.over; n++) {
        for (let i = 0; i < 27000 && !s.over && (seen.has(s.state.room) || n && s.talk); i++) move(); if (s.over) break; seen.add(s.state.room);
        if (!s.talk && talk) talk.hidden = true; s.step = dt => { spare += dt; while (spare >= DT && !s.over) { spare -= DT; slow(); } }; await wait(each * 1000); s.step = () => {};
      }
      for (let i = 0; i < 27000 && !s.over; i++) move();
    } finally { s.step = real; }
    if (s.over) await wait(500 + end * 1000); return true;
  }
  return { play, finishes, film, mind, some, kept, locks, end };
})();
