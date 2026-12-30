window.GAME = {
  "name": "{{nome}}",
  "language": "pt",
  "hero": "knight",
  "hearts": 4,
  "rooms": {
    "entrada": { "title": "Entrada", "theme": "castle", "map": [
      "########1########",
      "#.......L.......#",
      "#..o.........o..#",
      "#...T.......T...#",
      "2...............3",
      "#...T...!...T...#",
      "#..o.........o..#",
      "#.......P.......#",
      "########F########"
    ] },
    "cozinha": { "title": "Cozinha", "theme": "house", "map": [
      "#############",
      "#c....#....k#",
      "#..x..G.....#",
      "#.....#######",
      "#...........2",
      "#..x......x.#",
      "#...h.......#",
      "#############"
    ] },
    "jardim": { "title": "Jardim", "theme": "field", "map": [
      "TTTTTTTTTTTTTTT",
      "T..,....~~~~..T",
      "T.b.._..~~~~.aT",
      "3.....,.G.....T",
      "T.b.._..~~~~..T",
      "T....,..~~~~s.T",
      "TTTTTTTTTTTTTTT"
    ] },
    "torre": { "title": "Torre", "theme": "castle", "dark": true, "map": [
      "#############",
      "#h.........h#",
      "#...........#",
      "#.....Z.....#",
      "#...........#",
      "#..^.....^..#",
      "#...........#",
      "######1######"
    ] }
  },
  "legend": {
    "x": { "enemy": "osso" },
    "Z": { "enemy": "senhor" },
    "a": { "chest": "arco" },
    "!": { "sign": "Uma porta fecha-se. Outra abre-se quando não sobrar ninguém." }
  },
  "items": {
    "coroa": { "name": "Coroa", "look": "ring", "color": "yellow" },
    "arco": { "name": "Arco", "look": "bow", "gives": "bow" }
  },
  "enemies": {
    "osso": { "from": "w", "look": "skeleton", "health": 3, "speed": 1.8 },
    "senhor": {
      "from": "e",
      "name": "Senhor do castelo",
      "look": "skeleton",
      "color": "purple",
      "health": 12,
      "speed": 1.7,
      "size": 2,
      "boss": true,
      "shoots": true,
      "drops": "coroa"
    }
  },
  "end": { "if": "has coroa", "not": "Sem a coroa não saio daqui.", "text": "O castelo voltou a ter dono." }
};
