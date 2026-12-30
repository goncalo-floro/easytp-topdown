window.GAME = {
  "name": "{{nome}}",
  "language": "pt",
  "hero": "pirate",
  "hearts": 5,
  "speed": 5.5,
  "weapon": "both",
  "rooms": {
    "areal": { "title": "Areal", "theme": "beach", "map": [
      "TTTTTTTTTTTTTTTTTT",
      "T.......p.......TT",
      "T..R.........R..TT",
      "T.....~~~~~.....G1",
      "T.P...~~~~~..p..G1",
      "T.....~~~~~.....TT",
      "T..R.........R..TT",
      "T.......p.......TT",
      "TTTTTTTTTTTTTTTTTT"
    ] },
    "rochas": { "title": "Rochas", "theme": "beach", "map": [
      "RRRRRRRRRRRRRRRRRR",
      "R....q.....q....RR",
      "1...............G2",
      "1..h....R....p..G2",
      "R.......R.......RR",
      "R....q.....p....RR",
      "RRRRRRRRRRRRRRRRRR"
    ] },
    "barco": { "title": "Barco", "theme": "house", "map": [
      "##############",
      "#h.........h##",
      "2......V....##",
      "2...........LF",
      "#...........##",
      "#...........##",
      "##############"
    ] }
  },
  "legend": {
    "p": { "enemy": "pinca" },
    "q": { "enemy": "cuspe" },
    "V": { "enemy": "avo" }
  },
  "enemies": {
    "pinca": { "from": "e", "look": "crab", "health": 2, "speed": 2 },
    "cuspe": { "from": "s", "look": "crab", "color": "blue", "health": 3 },
    "avo": { "from": "e", "look": "crab", "color": "purple", "health": 14, "speed": 1.6, "size": 2, "boss": true, "shoots": true, "drops": "key" }
  }
};
