"use strict";
// Junta os ficheiros de um projeto. É igual na interface e no comando.
globalThis.Export = (() => {
  const BASES = ["web", "godot"];
  const safe = t => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  /** O nome que cada imagem da pessoa leva no projeto: { "npc:bia": "images/bia.png" }. As outras ficam em assets/. */
  const imageFile = (key, from) => `images/${Play.fileOf(key).replace(/\.png$/, "")}${/\.\w+$/.exec(from)?.[0].toLowerCase() ?? ".png"}`, soundFile = (key, from) => `sounds/${key}${/\.\w+$/.exec(from)?.[0].toLowerCase() ?? ".ogg"}`;
  /** { caminho: texto, ou { sheet } para um desenho nosso, ou { media } para um ficheiro da pessoa }. game.images e game.sounds dizem onde estão os da pessoa. */
  function build(game, base) {
    const files = {}, web = base === "web", at = web ? "" : "data/", own = structuredClone(game), art = Art.forGame(game); if (own.images) own.images = {}; if (own.sounds) own.sounds = {};
    for (const [key, v] of Object.entries(game.images ?? {})) { const from = v.file ?? v, to = imageFile(key, v.name ?? from); files[to] = { media: from }; own.images[key] = v.sheet ? { file: to, sheet: true } : to; }
    for (const [key, v] of Object.entries(game.sounds ?? {})) { const from = v.file ?? v, to = soundFile(key, v.name ?? from); files[to] = { media: from }; own.sounds[key] = to; }
    for (const [key, sheet] of Object.entries(art)) if (!own.images?.[key]) files[`assets/${Play.fileOf(key)}`] = { sheet };
    files[web ? "game.js" : `${at}game.json`] = web ? `window.GAME = ${Core.text(own).trimEnd()};\n` : Core.text(own); if (web) files["index.html"] = page(game); else files["icon.png"] = { sheet: Art.icon(game) }; return files;
  }
  const page = game => `<!DOCTYPE html>
<html lang="${game.language ?? "en"}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${safe(game.name)}</title>
  <meta name="description" content="${safe(game.description ?? game.name)}">
  <meta name="theme-color" content="#17131f">
  <link rel="icon" href="assets/key.png">
  <link rel="stylesheet" href="play.css">
  <style>html, body { height: 100%; margin: 0; background: #17131f; overscroll-behavior: none; } #game { position: fixed; inset: 0; }</style>
</head>
<body>
  <main id="game"></main>
  <script src="world.js"></script>
  <script src="play.js"></script>
  <script src="game.js"></script>
  <script>Play.open(document.getElementById("game"), GAME).then(g => { window.game = g; });</script>
</body>
</html>
`;
  /** Os testes que vão com o jogo: abre, começa e anda. */
  const PLAYER = what => `js await import(new URL('web-tests/player.js', document.baseURI).href), ${what}`, hasLock = game => Object.values(game.rooms).some(r => r.map.some(m => [...m].some(c => World.meaning(game, c)?.thing === "lock")));
  const tests = (game, say) => { const w = World.Session.WORDS[game.language] ?? World.Session.WORDS.en; return JSON.stringify({ speak: say("pt", "en"), tests: [{ name: say("O jogo começa", "The game starts"), do: ["open /", `click ${w.start}`, "count .td-card = 0", "js Boolean(window.game.session && !window.game.paused)", `count .td-hearts canvas = ${game.hearts ?? 3}`] }, { name: say("Dá para o acabar", "It can be finished"), do: ["open /", PLAYER("Player.finishes(GAME)")] }, { name: say("O progresso fica guardado", "Progress is saved"), do: ["open /", `click ${w.start}`, PLAYER("Player.some(game)"), "reload", `click ${w.go}`, PLAYER("Player.kept(game)")] }, ...(hasLock(game) ? [{ name: say("Portas trancadas", "Locked doors"), do: ["open /", `click ${w.start}`, PLAYER("Player.locks(game)")] }] : []), { name: say("O ecrã do fim", "The end screen"), do: ["open /", `click ${w.start}`, PLAYER("Player.end(game)"), `see ${w.win}`, `click ${w.again}`, "js !game.session.over && !game.paused"] }, { name: say("Teclado", "Keyboard"), do: ["open /", `click ${w.start}`, "js Boolean(window.game.session && !window.game.paused)", "js (game.session.talk = null, true)", "hold ArrowRight 0.3", "js game.session.hero.dir === 'right'", "hold ArrowUp 0.3", "js game.session.hero.dir === 'up'"] }, { name: say("Dedos, no telemóvel", "Fingers, on a phone"), do: ["phone", "open /", `click ${w.start}`, "js !document.querySelector('.td-touch').hidden"] }] }, null, 2) + "\n"; };
  const LEGEND = say => say("`#` parede, `T` árvore, `R` rocha, `H` casa, `~` água, `=` ponte, `:` caminho, `,` plantas, `^` espinhos, `P` início, `F` fim, `o` moeda, `h` coração, `k` chave, `L` porta trancada, `c` baú, `b` bloco, `_` placa, `G` portão, `w` `e` `s` inimigos, `1` a `9` portas", "`#` wall, `T` tree, `R` rock, `H` house, `~` water, `=` bridge, `:` path, `,` plants, `^` spikes, `P` start, `F` end, `o` coin, `h` heart, `k` key, `L` locked door, `c` chest, `b` block, `_` plate, `G` gate, `w` `e` `s` enemies, `1` to `9` doors");
  /** O README e o guia para uma IA. */
  function docs(base, name, say, tested = false) {
    const web = base === "web", file = web ? "game.js" : "data/game.json", readme = `# ${name}\n\n${say("Um jogo visto de cima, feito com a ferramenta [Top-Down](https://github.com/goncalo-floro/easytp-topdown).", "A top-down game, made with the [Top-Down](https://github.com/goncalo-floro/easytp-topdown) tool.")}\n\n## ${say("Jogar", "Play")}\n\n${web ? say("Abre o `index.html` com dois cliques. Funciona em Windows, Mac, Linux e telemóveis, sem instalar nada.", "Open `index.html` with a double click. It works on Windows, Mac, Linux and phones, with nothing to install.") : say("Abre a pasta no [Godot 4](https://godotengine.org/download) e carrega em **F5**. Para fazer um programa de Windows, usa **Projeto > Exportar**: já está preparado.", "Open the folder in [Godot 4](https://godotengine.org/download) and press **F5**. To make a Windows program, use **Project > Export**: it's already set up.")}\n\n## ${say("Mudar", "Change")}\n\n- ${say(`**Mapas, conversas e missões:** estão em \`${file}\`. Também o podes abrir na ferramenta Top-Down.`, `**Maps, dialogue and quests:** they're in \`${file}\`. You can also open it in the Top-Down tool.`)}\n- ${say("**Desenhos:** troca as imagens de `assets/` por outras com o mesmo nome.", "**Art:** replace the pictures in `assets/` with others that have the same name.")}\n${web ? `\n## ${say("Publicar no GitHub Pages", "Publish on GitHub Pages")}\n\n1. ${say("Cria um repositório no GitHub e envia para lá esta pasta, no ramo `main`.", "Create a repository on GitHub and push this folder to it, on the `main` branch.")}\n2. ${say("Nele, abre **Settings > Pages** e escolhe **GitHub Actions** em **Source**.", "In it, open **Settings > Pages** and choose **GitHub Actions** under **Source**.")}\n3. ${say("Abre **Actions > Publicar** e carrega em **Run workflow**. A partir daí, publica-se sozinho.", "Open **Actions > Publicar** and press **Run workflow**. From then on it publishes by itself.")}\n` : ""}`;
    const guide = `# ${name}\n\n${say(`Tudo o que é do jogo está em \`${file}\`: mapas, pessoas, conversas, objetos e missões. Para o mudar, muda só esse ficheiro.`, `Everything about the game is in \`${file}\`: maps, people, dialogue, items and quests. To change it, change only that file.`)}\n\n${say("Cada letra de um mapa é um quadrado", "Each letter in a map is a square")}: ${LEGEND(say)}. ${say("O mesmo número em dois sítios é a mesma porta. As outras letras estão em `legend`.", "The same number in two places is the same door. Other letters are in `legend`.")}\n\n${web ? say("`world.js` são as regras e `play.js` o ecrã e os comandos. Abre-se sem compilar nada.", "`world.js` is the rules and `play.js` the screen and controls. Nothing to compile.") : say("`src/world.gd` são as regras e `src/play.gd` o ecrã e os comandos. `godot --headless --path . -- --check` diz se o jogo abre.", "`src/world.gd` is the rules and `src/play.gd` the screen and controls. `godot --headless --path . -- --check` says whether the game opens.")}\n${tested ? `\n${say("Depois de uma mudança, `node web-tests/run.mjs` diz em poucas linhas se ficou tudo bem.", "After a change, `node web-tests/run.mjs` says in a few lines whether all is well.")}\n` : ""}`;
    return { "README.md": readme, "AGENTS.md": guide, "CLAUDE.md": "@AGENTS.md\n" };
  }
  /** Lê um game.js, um game.json, ou o que uma IA escreveu à volta dele. */
  const parse = text => JSON.parse(text.replace(/^\uFEFF/, "").replace(/^[^{]*?(?=\{)/, "").replace(/\}[^}]*$/, "}"));
  return { BASES, build, docs, tests, parse, imageFile, LEGEND };
})();
