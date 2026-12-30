# Fazer um jogo visto de cima a partir de uma descrição

Escreve um `game.json` com os mapas, as pessoas e o que elas dizem. O resto (andar, lutar, conversas, inventário, menus, gravar, telemóvel, comando) já vem feito.

```bash
node topdown.mjs check   game.json                      # diz o que está mal, e se dá para acabar o jogo
node topdown.mjs new     game.json [pasta] --base web   # web (browser, telemóvel e Windows) ou godot
node topdown.mjs new     desenho.jpg [pasta]            # de um desenho ou fotografia faz logo o jogo
node topdown.mjs draw    desenho.jpg game.json          # ou só a descrição, para a mudares antes
node topdown.mjs update  "pasta/O meu jogo"             # depois de mudar o game.js (ou data/game.json) do projeto
node topdown.mjs example adventure                      # um jogo inteiro: adventure, maze, arena ou blank
```

O `new` cria uma pasta com o nome do jogo. O `check` diz uma ordem por que se pode acabar o jogo: não é preciso jogá-lo.

## Exemplo

```json
{
  "name": "A flor da Ana", "language": "pt", "hero": "fox", "weapon": "sword",
  "people": {
    "ana": { "name": "Ana", "look": "granny", "says": [
      { "if": "has flor", "text": ["Que linda!", "Obrigada."], "take": "flor", "done": "flor", "end": true },
      { "if": "doing flor", "text": "Está na gruta." },
      { "text": "Trazes-me uma flor?", "ask": { "Sim": { "text": "Boa!", "start": "flor" }, "Não": "Que pena." } }
    ] }
  },
  "items": { "flor": { "name": "Flor azul", "look": "flower", "color": "blue" } },
  "quests": { "flor": { "title": "Uma flor para a Ana" } },
  "legend": { "A": { "npc": "ana" }, "f": { "item": "flor" }, "C": { "chest": "key" } },
  "rooms": {
    "aldeia": { "title": "Aldeia", "theme": "field", "map": ["TTTTTTTTT", "T..HHH..T", "T..HHH.AT", "T.P.....1", "TTTTTTTTT"] },
    "gruta": { "title": "Gruta", "theme": "cave", "dark": true, "map": ["#########", "1..w..#f#", "#.....L.#", "#C....###", "#########"] }
  }
}
```

## O mapa

Cada letra é um quadrado. As linhas têm todas o mesmo tamanho.

| | | | |
|---|---|---|---|
| `.` chão | `#` parede | `T` árvore | `R` rocha |
| `H` casa (várias juntas) | `~` água | `=` ponte | `:` caminho |
| `,` plantas | `^` espinhos (tiram vida) | `P` início (só um) | `F` fim |
| `o` moeda | `h` coração | `k` chave | `L` porta trancada (gasta uma chave) |
| `c` baú com 5 moedas | `b` bloco que se empurra | `_` botão no chão | `G` portão |
| `w` inimigo ao acaso | `e` inimigo que persegue | `s` inimigo que dispara | `1` a `9` portas |

- **Portas:** o mesmo número em dois sítios liga-os. Precisam de um quadrado livre ao lado. Numa casa, põe o número no meio da última linha de `H`.
- **Portões `G`:** abrem com todos os `_` da sala carregados. Numa sala sem `_`, abrem quando não sobrarem inimigos.
- **As outras letras** dizes tu em `legend`: `{ "npc": id }`, `{ "sign": "texto" }` (com `"look"`: `lighthouse`, `boat` ou `well`, é um farol, um barco ou um poço em vez de uma placa), `{ "item": id }`, `{ "chest": "3 coins" }`, `{ "enemy": id }`, `{ "lock": id }` (com `"keep": true` não o gasta), `{ "tile": "T" }`.

## As partes

- **Jogo:** `name`, `description`, `language` (pt, en, es, fr, de), `hero`, `hearts` (3), `speed` (4.5), `weapon` (sword, bow, both ou none), `intro` (texto ao começar), `end` (`{ "if", "not", "text" }`: a condição do `F`, o que se diz se ainda não der, e o que se diz ao ganhar).
- **Salas:** `title`, `theme`, `dark`, `map`. Temas: field, forest, cave, house, castle, desert, snow, beach.
- **Pessoas:** `name`, `look`, `color`, `says`. Aspetos, também para `hero`: knight, mage, girl, boy, elder, granny, farmer, king, queen, guard, pirate, robot, cat, fox.
- **Falas:** diz-se a primeira cujo `if` se cumpra, por isso a que não tem `if` fica no fim. `text` pode ser uma lista de páginas. Mais: `ask`, `give`, `take`, `start`, `done`, `heal`, `leave`, `end`. O que dão, dão uma vez (com `"again": true`, sempre).
- **Condições:** `has chave`, `has 3 coins`, `doing missão`, `done missão`, `met pessoa`, `beat inimigo`, com `not` antes para o contrário, e vírgulas para juntar.
- **Objetos:** `name`, `look`, `color`, `gives` (sword, bow, boots ou heart). Aspetos: key, potion, flower, gem, ring, book, letter, food, sword, bow, boots, star, heart. `coins`, `heart` e `key` já existem.
- **Inimigos:** `from` (w, e ou s), `look` (slime, bat, plant, skeleton, ghost, crab), `color`, `health`, `speed`, `damage`, `size`, `boss`, `shoots`, `drops`.
- **Cores:** red, orange, yellow, green, blue, purple, pink, brown, white, black.
- **Imagens e sons da pessoa:** `"images": { "hero": "heroi.png", "npc:ana": "ana.png", "item:flor": "flor.png", "enemy:w": "gosma.png" }` e `"sounds": { "music": "tema.mp3", "hit": "pum.wav" }`, com caminhos a partir do `game.json`. Uma folha com 3 colunas (parado, passo, passo) e 3 linhas (frente, costas, lado direito) escreve-se `{ "file": "heroi.png", "sheet": true }`.

## De um desenho

Um mapa num papel, com o nome ao lado de cada coisa: parede, árvore, água, casa, porta, chave, baú, inimigo, jogador, saída. Um nome que não conhece, como "Ana", passa a ser uma pessoa. **Não abras a imagem:** o comando vê-a por ti e mostra o mapa. O que ficar mal, corrige-se com `--names "círculo vermelho=w,Ana=c"`.
