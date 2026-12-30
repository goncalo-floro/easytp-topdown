# {{nome}}

Tudo o que é do jogo está em `data/game.json`: mapas, pessoas, conversas, objetos e missões. Para o mudar, muda só esse ficheiro.

Cada letra de um mapa é um quadrado: `#` parede, `T` árvore, `R` rocha, `H` casa, `~` água, `=` ponte, `:` caminho, `,` plantas, `^` espinhos, `P` início, `F` fim, `o` moeda, `h` coração, `k` chave, `L` porta trancada, `c` baú, `b` bloco, `_` placa, `G` portão, `w` `e` `s` inimigos, `1` a `9` portas. O mesmo número em dois sítios é a mesma porta. As outras letras estão em `legend`.

`src/world.gd` são as regras e `src/play.gd` o ecrã e os comandos. `godot --headless --path . -- --check` diz se o jogo abre.
