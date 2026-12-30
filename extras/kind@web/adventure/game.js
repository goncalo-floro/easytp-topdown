window.GAME = {
  "name": "{{nome}}",
  "language": "pt",
  "hero": "girl",
  "hearts": 3,
  "weapon": "none",
  "intro": "O sino da aldeia desapareceu. Sem ele, ninguém acorda a horas.",
  "rooms": {
    "aldeia": { "title": "Aldeia", "theme": "field", "map": [
      "TTTTTTTTTTTTTTTTTT",
      "T,..HHHH....HHHH.T",
      "T...HHHH....HHHH.T",
      "T...HH2H..,.HHHH.T",
      "T.....:.B......,.T",
      "T.,...:....~~~...T",
      "T..P..::::.~~~.,.T",
      "T........:.....!:1",
      "T..,.t...::::::::1",
      "T...........,....T",
      "TTTTTTTTTTTTTTTTTT"
    ] },
    "casa": { "title": "Casa da Bia", "theme": "house", "map": [
      "#########",
      "#c.....h#",
      "#.......#",
      "#..,....#",
      "#.......#",
      "####2####"
    ] },
    "floresta": { "title": "Floresta", "theme": "forest", "map": [
      "TTTTTTTTT3TTTTTTTT",
      "T..o..TT.:.TT..f.T",
      "T.w...T..:..T....T",
      "T...,.....:.....TT",
      "TTT...o...:..w...T",
      "T....TT...:.TT...T",
      "1:::::::::::...o.T",
      "1....w.TT.....,..T",
      "T.,....TTT..~~~..T",
      "T...o......,~~~.cT",
      "TTTTTTTTTTTTTTTTTT"
    ] },
    "gruta": { "title": "Gruta", "theme": "cave", "dark": true, "map": [
      "##################",
      "#......#####.....#",
      "#.b.._.G...L..K..#",
      "#..i...#...#.....#",
      "#.b.._.#.e.#.....#",
      "#......#...#.....#",
      "###.####.e.#######",
      "#...e..#..c#######",
      "#..^^..#..h#######",
      "#......###########",
      "####3#############"
    ] }
  },
  "legend": {
    "B": { "npc": "bia" },
    "t": { "npc": "tome" },
    "f": { "item": "flor" },
    "K": { "enemy": "rei" },
    "!": { "sign": "Floresta. Cuidado com as gosmas." },
    "i": { "sign": "Empurra os blocos para cima das placas." }
  },
  "people": {
    "bia": {
      "name": "Bia",
      "look": "granny",
      "says": [
        { "if": "done sino", "text": "Que som tão bonito. Obrigada!" },
        { "if": "has sino", "text": ["O nosso sino!", "Pendura-o já, que está quase na hora."], "take": "sino", "done": "sino", "end": true },
        { "if": "doing sino", "text": "A gruta fica para lá da floresta. Leva a espada do Tomé." },
        {
          "text": ["Os morcegos levaram o nosso sino para a gruta.", "Vais buscá-lo?"],
          "ask": { "Vou já": {"text": "Que coragem! O Tomé tem uma espada velha.", "start": "sino"}, "Agora não": "Volta quando quiseres." }
        }
      ]
    },
    "tome": {
      "name": "Tomé",
      "look": "farmer",
      "says": [
        { "if": "doing sino, not has espada", "text": "Vais à gruta? Leva isto.", "give": "espada" },
        { "if": "has flor", "text": "Uma flor azul! A minha preferida. Toma lá esta chave, estava no poço.", "take": "flor", "give": "key" },
        { "if": "doing sino", "text": "Dizem que há flores azuis na floresta." },
        "Dorme-se tão bem sem o sino."
      ]
    }
  },
  "items": {
    "espada": { "name": "Espada velha", "look": "sword", "gives": "sword" },
    "flor": { "name": "Flor azul", "look": "flower", "color": "blue" },
    "sino": { "name": "Sino", "look": "star", "color": "yellow" }
  },
  "quests": {
    "sino": { "title": "O sino perdido", "text": "Traz o sino de volta à Bia." }
  },
  "enemies": {
    "rei": { "from": "e", "name": "Rei dos morcegos", "look": "bat", "color": "red", "health": 8, "speed": 1.9, "size": 2, "boss": true, "shoots": true, "drops": "sino" }
  }
};
