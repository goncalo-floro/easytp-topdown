"use strict";
// Os jogos de onde se pode começar. São também os exemplos do guia.
globalThis.Examples = (() => {
  const T = (l, pt, en) => l === "pt" ? pt : en;
  const adventure = l => ({
    name: T(l, "O sino da aldeia", "The village bell"), language: l, hero: "girl", hearts: 3, weapon: "none",
    intro: T(l, "O sino da aldeia desapareceu. Sem ele, ninguém acorda a horas.", "The village bell is gone. Without it, nobody wakes up on time."),
    people: {
      bia: { name: "Bia", look: "granny", says: [{ if: "done sino", text: T(l, "Que som tão bonito. Obrigada!", "What a lovely sound. Thank you!") }, { if: "has sino", text: T(l, ["O nosso sino!", "Pendura-o já, que está quase na hora."], ["Our bell!", "Hang it up quickly, it's almost time."]), take: "sino", done: "sino", end: true }, { if: "doing sino", text: T(l, "A gruta fica para lá da floresta. Leva a espada do Tomé.", "The cave is past the forest. Take Tomé's sword.") }, { text: T(l, ["Os morcegos levaram o nosso sino para a gruta.", "Vais buscá-lo?"], ["The bats took our bell to the cave.", "Will you go and get it?"]), ask: { [T(l, "Vou já", "On my way")]: { text: T(l, "Que coragem! O Tomé tem uma espada velha.", "How brave! Tomé has an old sword."), start: "sino" }, [T(l, "Agora não", "Not now")]: T(l, "Volta quando quiseres.", "Come back any time.") } }] },
      tome: { name: "Tomé", look: "farmer", says: [{ if: "doing sino, not has espada", text: T(l, "Vais à gruta? Leva isto.", "Going to the cave? Take this."), give: "espada" }, { if: "has flor", text: T(l, "Uma flor azul! A minha preferida. Toma lá esta chave, estava no poço.", "A blue flower! My favourite. Have this key, it was in the well."), take: "flor", give: "key" }, { if: "doing sino", text: T(l, "Dizem que há flores azuis na floresta.", "They say there are blue flowers in the forest.") }, T(l, "Dorme-se tão bem sem o sino.", "You sleep so well without the bell.")] }
    },
    items: { espada: { name: T(l, "Espada velha", "Old sword"), look: "sword", gives: "sword" }, flor: { name: T(l, "Flor azul", "Blue flower"), look: "flower", color: "blue" }, sino: { name: T(l, "Sino", "Bell"), look: "star", color: "yellow" } },
    quests: { sino: { title: T(l, "O sino perdido", "The lost bell"), text: T(l, "Traz o sino de volta à Bia.", "Bring the bell back to Bia.") } },
    enemies: { rei: { from: "e", name: T(l, "Rei dos morcegos", "Bat king"), look: "bat", color: "red", health: 8, speed: 1.9, size: 2, boss: true, shoots: true, drops: "sino" } },
    legend: { B: { npc: "bia" }, t: { npc: "tome" }, f: { item: "flor" }, K: { enemy: "rei" }, "!": { sign: T(l, "Floresta. Cuidado com as gosmas.", "Forest. Beware of the slimes.") }, i: { sign: T(l, "Empurra os blocos para cima das placas.", "Push the blocks onto the plates.") } },
    rooms: {
      aldeia: { title: T(l, "Aldeia", "Village"), theme: "field", map: ["TTTTTTTTTTTTTTTTTT", "T,..HHHH....HHHH.T", "T...HHHH....HHHH.T", "T...HH2H..,.HHHH.T", "T.....:.B......,.T", "T.,...:....~~~...T", "T..P..::::.~~~.,.T", "T........:.....!:1", "T..,.t...::::::::1", "T...........,....T", "TTTTTTTTTTTTTTTTTT"] },
      casa: { title: T(l, "Casa da Bia", "Bia's house"), theme: "house", map: ["#########", "#c.....h#", "#.......#", "#..,....#", "#.......#", "####2####"] },
      floresta: { title: T(l, "Floresta", "Forest"), theme: "forest", map: ["TTTTTTTTT3TTTTTTTT", "T..o..TT.:.TT..f.T", "T.w...T..:..T....T", "T...,.....:.....TT", "TTT...o...:..w...T", "T....TT...:.TT...T", "1:::::::::::...o.T", "1....w.TT.....,..T", "T.,....TTT..~~~..T", "T...o......,~~~.cT", "TTTTTTTTTTTTTTTTTT"] },
      gruta: { title: T(l, "Gruta", "Cave"), theme: "cave", dark: true, map: ["##################", "#......#####.....#", "#.b.._.G...L..K..#", "#..i...#...#.....#", "#.b.._.#.e.#.....#", "#......#...#.....#", "###.####.e.#######", "#...e..#..c#######", "#..^^..#..h#######", "#......###########", "####3#############"] }
    }
  });
  const maze = l => ({
    name: T(l, "O castelo sem dono", "The empty castle"), language: l, hero: "knight", hearts: 4,
    enemies: { osso: { from: "w", look: "skeleton", health: 3, speed: 1.8 }, senhor: { from: "e", name: T(l, "Senhor do castelo", "Lord of the castle"), look: "skeleton", color: "purple", health: 12, speed: 1.7, size: 2, boss: true, shoots: true, drops: "coroa" } },
    items: { coroa: { name: T(l, "Coroa", "Crown"), look: "ring", color: "yellow" }, arco: { name: T(l, "Arco", "Bow"), look: "bow", gives: "bow" } }, end: { if: "has coroa", not: T(l, "Sem a coroa não saio daqui.", "I'm not leaving without the crown."), text: T(l, "O castelo voltou a ter dono.", "The castle has a rightful owner again.") },
    legend: { x: { enemy: "osso" }, Z: { enemy: "senhor" }, a: { chest: "arco" }, "!": { sign: T(l, "Uma porta fecha-se. Outra abre-se quando não sobrar ninguém.", "One door shuts. Another opens when nobody is left.") } },
    rooms: {
      entrada: { title: T(l, "Entrada", "Entrance"), theme: "castle", map: ["########1########", "#.......L.......#", "#..o.........o..#", "#...T.......T...#", "2...............3", "#...T...!...T...#", "#..o.........o..#", "#.......P.......#", "########F########"] },
      cozinha: { title: T(l, "Cozinha", "Kitchen"), theme: "house", map: ["#############", "#c....#....k#", "#..x..G.....#", "#.....#######", "#...........2", "#..x......x.#", "#...h.......#", "#############"] },
      jardim: { title: T(l, "Jardim", "Garden"), theme: "field", map: ["TTTTTTTTTTTTTTT", "T..,....~~~~..T", "T.b.._..~~~~.aT", "3.....,.G.....T", "T.b.._..~~~~..T", "T....,..~~~~s.T", "TTTTTTTTTTTTTTT"] },
      torre: { title: T(l, "Torre", "Tower"), theme: "castle", dark: true, map: ["#############", "#h.........h#", "#...........#", "#.....Z.....#", "#...........#", "#..^.....^..#", "#...........#", "######1######"] }
    }
  });
  const arena = l => ({
    name: T(l, "Última noite na praia", "Last night at the beach"), language: l, hero: "pirate", hearts: 5, speed: 5.5, weapon: "both",
    enemies: { pinca: { from: "e", look: "crab", health: 2, speed: 2 }, cuspe: { from: "s", look: "crab", color: "blue", health: 3 }, avo: { from: "e", look: "crab", color: "purple", health: 14, speed: 1.6, size: 2, boss: true, shoots: true, drops: "key" } },
    legend: { p: { enemy: "pinca" }, q: { enemy: "cuspe" }, V: { enemy: "avo" } },
    rooms: {
      areal: { title: T(l, "Areal", "Sands"), theme: "beach", map: ["TTTTTTTTTTTTTTTTT", "T.......p.......T", "T..R.........R..T", "T.....~~~~~.....G1", "T.P...~~~~~..p..G1", "T.....~~~~~.....T", "T..R.........R..T", "T.......p.......T", "TTTTTTTTTTTTTTTTT"].map(r => r.padEnd(18, "T")) },
      rochas: { title: T(l, "Rochas", "Rocks"), theme: "beach", map: ["RRRRRRRRRRRRRRRRR", "R....q.....q....R", "1...............G2", "1..h....R....p..G2", "R.......R.......R", "R....q.....p....R", "RRRRRRRRRRRRRRRRR"].map(r => r.padEnd(18, "R")) },
      barco: { title: T(l, "Barco", "Ship"), theme: "house", map: ["#############", "#h.........h#", "2......V....#", "2...........L", "#...........#", "#...........#", "#############"].map((r, y) => r + (y === 3 ? "F" : "#")) }
    }
  });
  const blank = l => ({ name: T(l, "O meu jogo", "My game"), language: l, hero: "boy", hearts: 3, rooms: { inicio: { title: T(l, "Início", "Start"), theme: "field", map: ["TTTTTTTTTTTTTTT", ...Array(3).fill("T.............T"), "T......P......T", ...Array(4).fill("T.............T"), "TTTTTTTTTTTTTTT"] } } });
  const KINDS = { adventure, maze, arena, blank };
  return { KINDS, make: (kind, language = "en") => (KINDS[kind] ?? blank)(language) };
})();
