# {{nome}}

Tudo o que é do jogo está em `game.js`: mapas, pessoas, conversas, objetos e missões. Para o mudar, muda só esse ficheiro.

Cada letra de um mapa é um quadrado: `#` parede, `T` árvore, `R` rocha, `H` casa, `~` água, `=` ponte, `:` caminho, `,` plantas, `^` espinhos, `P` início, `F` fim, `o` moeda, `h` coração, `k` chave, `L` porta trancada, `c` baú, `b` bloco, `_` placa, `G` portão, `w` `e` `s` inimigos, `1` a `9` portas. O mesmo número em dois sítios é a mesma porta. As outras letras estão em `legend`.

`world.js` são as regras e `play.js` o ecrã e os comandos. Abre-se sem compilar nada.

Depois de uma mudança, `node web-tests/run.mjs` diz em poucas linhas se ficou tudo bem.
