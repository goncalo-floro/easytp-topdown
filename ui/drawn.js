"use strict";
// Faz um jogo a partir do que o Rabisco viu num desenho: cada coisa passa a uma letra do mapa, e um nome que não se conhece passa a ser uma pessoa.
globalThis.Drawn = (() => {
  const WORDS = {
    "#": "parede paredes muro muros wall walls pared mur wand mauer", T: "árvore árvores floresta tree trees forest árbol árboles arbre arbres baum bäume", "~": "água rio lago mar water river lake sea agua río eau wasser", ":": "caminho estrada path road camino chemin weg", "=": "ponte bridge puente pont brücke", ",": "flores relva flowers grass flores fleurs blumen",
    "^": "espinhos picos lava spikes pinchos piques stacheln", R: "pedra pedras rocha rock rocks stone piedra pierre stein", H: "casa casas house home hut maison haus cabana", P: "jogador herói heroi eu início inicio player hero start jugador héroe joueur héros spieler held", F: "fim saída saida meta bandeira end exit goal finish flag salida sortie ausgang ziel", o: "moeda moedas ouro coin coins gold moneda monedas pièce münze", h: "coração vida heart life corazón cœur herz",
    k: "chave key llave clé schlüssel", L: "trancada cadeado lock locked cerradura serrure schloss", c: "baú bau tesouro arca chest treasure cofre coffre truhe", b: "bloco caixa caixote block crate box bloque caja bloc kiste", _: "placa plate placa plaque platte", G: "portão grade gate verja grille tor", w: "inimigo inimigos monstro gosma enemy monster slime enemigo monstruo ennemi monstre gegner feind", e: "morcego fantasma voador bat ghost murciélago fantasma chauve-souris fledermaus geist", s: "atirador canhão torre shooter cannon turret planta plant", door: "porta portas door doors puerta porte tür"
  };
  // Só as palavras de um mapa: com as do Platformer e do Sites, uma pessoa chamada Rosa passava a "roi"
  const words = () => [...new Set([...Words.list(WORDS), ..."Ana Rosa Maria João Pedro Rui Bia Tomé Zé Leo Lia Eva Max Luna Marta Sofia Tiago Inês avó avô rei rainha mago fada bruxa guarda pirata vendedor loja amigo amiga king queen wizard witch guard friend".split(" ")])];
  /** { game, rows, kinds, people, unknown }. as troca nomes: { "círculo vermelho": "w" }. "" deixa de fora. */
  function build(result, { lang = "en", as = {}, name, say = (pt, en) => en } = {}) {
    const call = e => Reader.nameOf(e, say), kinds = {}, list = result.elements.filter(e => e.w > 2 && e.h > 2 || e.shape === "line"), small = list.filter(e => e.shape !== "line" && Math.max(e.w, e.h) < result.width * .2).map(e => Math.max(e.w, e.h)).sort((a, b) => a - b); if (!list.length) return null;
    for (const e of list) { const n = call(e); if (kinds[n] !== undefined) continue; kinds[n] = as[n] ?? (e.name ? Words.meaning(e.name, WORDS) || "npc" : e.shape === "line" || e.hollow ? "#" : e.color === "blue" && e.w * e.h > result.width * result.height * .02 ? "~" : e.color === "green" ? "T" : ""); }
    const unit = result.width / Math.max(12, Math.min(30, Math.round(result.width / Math.max(result.width / 48, (small[small.length >> 1] ?? result.width / 20) / 1.25)))), cols = Math.round(result.width / unit) + 2, rows = Math.round(result.height / unit) + 2, grid = Array.from({ length: rows }, () => Array(cols).fill(".")), put = (x, y, l) => { if (grid[y]?.[x] !== undefined) grid[y][x] = l; }, X = v => Math.round(v / unit) + 1, area = "#T~:=,^RH";
    const people = {}, legend = {}, spare = [..."ABCDEIJKMNOQSUVWXYZadfgijlmnpqrtuvxyz"]; let ends = 0, door = 0;
    for (const e of list.filter(e => area.includes(kinds[call(e)]) && kinds[call(e)]).sort((a, b) => b.w * b.h - a.w * a.h)) {
      const l = kinds[call(e)], x0 = X(e.x), y0 = X(e.y), x1 = Math.max(x0 + 1, X(e.x + e.w)), y1 = Math.max(y0 + 1, X(e.y + e.h)); for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (!(e.hollow && l === "#") || x === x0 || y === y0 || x === x1 - 1 || y === y1 - 1) put(x, y, l);
    }
    const free = (x, y) => { for (let r = 0; r < 6; r++) for (let v = -r; v <= r; v++) for (let u = -r; u <= r; u++) if (Math.max(Math.abs(u), Math.abs(v)) === r && ".:,".includes(grid[y + v]?.[x + u] ?? "#") && x + u > 0 && y + v > 0 && x + u < cols - 1 && y + v < rows - 1) return [x + u, y + v]; return [x, y]; };
    for (const e of list) {
      let l = kinds[call(e)]; if (!l || area.includes(l)) continue; const cx = Math.floor((e.x + e.w / 2) / unit) + 1, cy = Math.floor((e.y + e.h / 2) / unit) + 1;
      if (l === "npc") { const id = Words.plain(call(e)).replace(/ /g, "-") || "pessoa"; if (!people[id]) { const looks = Object.keys(Core.PEOPLE), letter = spare.shift(); people[id] = { name: call(e).replace(/^./, c => c.toUpperCase()), look: looks[(3 + Object.keys(people).length * 5) % looks.length], says: [{ pt: "Olá!", es: "¡Hola!", fr: "Salut !", de: "Hallo!" }[lang] ?? "Hello!"] }; legend[letter] = { npc: id }; people[id].letter = letter; } l = people[id].letter; }
      if (l === "door") { door++; if (door > 2) continue; put(cx, cy, "1"); continue; } if (l === "P" && grid.some(r => r.includes("P"))) continue; if (l === "F") ends++; put(...(["L", "G"].includes(l) ? [cx, cy] : free(cx, cy)), l);
    }
    if (door === 1) for (const r of grid) r.forEach((c, x) => { if (c === "1") r[x] = ends ? "." : "F"; });
    const edge = Object.values(kinds).includes("#") ? "#" : "T"; grid.forEach((r, y) => r.forEach((c, x) => { if (y === 0 || x === 0 || y === rows - 1 || x === cols - 1) r[x] = edge; })); if (!grid.some(r => r.includes("P"))) put(...free(cols >> 1, rows - 2), "P"); for (const p of Object.values(people)) delete p.letter;
    const title = result.texts.find(t => t.use === "title")?.text, game = { name: name ?? (title ? title[0].toUpperCase() + title.slice(1) : { pt: "Jogo do desenho", es: "Juego del dibujo", fr: "Jeu du dessin", de: "Gezeichnetes Spiel" }[lang] ?? "Drawn game"), language: lang, hero: "boy", hearts: 3, ...(Object.keys(people).length && { people, legend }), rooms: { [say("mapa", "map")]: { theme: "field", map: grid.map(r => r.join("")) } } };
    return { game, kinds, unknown: Object.keys(kinds).filter(k => !kinds[k]), doubts: result.texts.filter(t => t.sure < .55).map(t => t.text) };
  }
  return { WORDS, words, build };
})();
