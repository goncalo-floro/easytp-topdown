"use strict";
// Os nomes que as pessoas costumam dar às coisas, em cinco línguas, e o que querem dizer em cada ferramenta.
// Servem para duas coisas: acertar no que a letra não deixa ver bem, e fazer logo o mapa.
globalThis.Words = (() => {
  const PLATFORMER = { // a letra é a do mapa do Platformer
    "#": "chão solo terra parede bloco blocos ground floor wall block blocks suelo tierra pared bloque sol terre mur bloc boden wand",
    "=": "plataforma plataformas prancha tábua ponte platform platforms plank bridge plataforma puente plateforme pont plattform brücke",
    P: "jogador herói heroi personagem boneco início inicio player hero start character jugador héroe inicio personaje joueur héros départ spieler held",
    F: "saída saida fim porta bandeira meta chegada exit end door flag goal finish salida puerta bandera sortie porte drapeau ausgang ziel tür",
    o: "moeda moedas ouro coin coins gold moneda monedas pièce pièces münze münzen",
    w: "inimigo inimigos mau monstro besouro enemy enemies monster beetle enemigo enemigos monstruo ennemi ennemis monstre gegner feind",
    f: "voador morcego traça mosca abelha fantasma flyer bat moth fly bee ghost volador murciélago chauve-souris fledermaus geist",
    p: "planta flor plant flower fleur pflanze", B: "chefe boss rei jefe king roi könig",
    "^": "espinhos espinho picos pico spikes spike pinchos pincho piques pique stacheln", s: "serra saw sierra scie säge", m: "lama mud barro boue schlamm", b: "armadilha trap trampa piège falle", e: "choque elétrico raio electric shock eléctrico électrique strom",
    c: "caixa caixote crate box caja caisse kiste", l: "elevador lift elevator ascensor ascenseur aufzug", C: "checkpoint controlo", t: "tocha torch antorcha torche fackel", v: "pássaro ave bird pájaro oiseau vogel"
  };
  const SITE = { // a chave é o que isso é numa página do Sites
    menu: "menu menú menü cabeçalho navegação header navbar nav", hero: "título titulo title abertura título titre titel destaque", image: "imagem foto fotografia image picture photo imagen bild", button: "botão botao button botón bouton knopf",
    cards: "cartão cartões cartoes card cards tarjeta tarjetas carte cartes karte karten serviços servicos services produtos products", gallery: "galeria gallery galería galerie fotos photos imagens images", text: "texto text parágrafo texte",
    contact: "contacto contactos contact kontakt formulário email", faq: "perguntas questions faq preguntas fragen", video: "vídeo video filme", footer: "rodapé rodape footer pie fuß",
    numbers: "números numeros numbers chiffres zahlen", quote: "citação citacao frase quote testemunho testimonial cita citation zitat", timeline: "programa agenda horário horario timeline schedule percurso calendário"
  };
  const plain = t => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const best = words => { const by = new Map(); for (const w of words) { const p = plain(w); if (!by.has(p)) by.set(p, w); } return [...by.values()]; }; // saida e saída são a mesma: fica a que vem primeiro
  const list = set => [...new Set(Object.values(set).flatMap(t => t.split(" ")))], all = best([...list(PLATFORMER), ...list(SITE), ..."lava água gelo chave tesouro árvore casa nuvem lua mola escada canhão vida coração estrela water ice key chest tree house cloud moon spring ladder cannon life heart star agua hielo llave árbol nube eau glace clé arbre nuage wasser eis baum wolke".split(" ")]);
  /** O que um nome quer dizer: a letra do Platformer, ou o bloco do site. Aceita "moeda 2" e "moedas grandes". */
  function meaning(name, set) { const parts = plain(name).split(" "); for (const [key, text] of Object.entries(set)) { const words = text.split(" ").map(plain); if (words.includes(parts.join(" ")) || parts.some(p => words.includes(p))) return key; } return ""; }
  /** Se é uma coisa comprida, como o chão. undefined quando não se sabe. */
  const long = name => { const m = meaning(name, PLATFORMER); return m ? "#=".includes(m) : undefined; };
  return { long, PLATFORMER, SITE, all, list, meaning, plain };
})();
