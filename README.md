# Top-Down

Uma ferramenta para o [Easy Templates](https://github.com/goncalo-floro/easy_templates) que faz jogos vistos de cima: aventuras, castelos com chaves, labirintos e lutas. Pintas os mapas, escreves o que as pessoas dizem, e joga-se logo.

### [▶ Abrir a Top-Down](https://goncalo-floro.github.io/easytp-topdown/) · [Instalar no Claude](https://claude.ai/customize/plugins/id/3e270c54-5b4d-4e25-bcf8-0b682eb686bb%40anthropic-plugin-directory?via=directory)

![O mapa de uma aldeia na interface, com a casa, as pessoas e as portas numeradas](demo/interface.png)

## O que traz

- **Mapas com portas numeradas.** O mesmo número em duas salas liga-as. Há 8 aspetos, do campo à gruta às escuras.
- **Pessoas que falam.** Cada uma diz coisas diferentes conforme o que já fizeste, faz perguntas, dá e pede objetos, e começa missões.
- **Chaves, baús, blocos, botões e portões**, inimigos que andam, perseguem ou disparam, e chefes.
- **Diz se dá para acabar.** A cada mudança, o jogo é resolvido sozinho e aparece o que falta.
- **A partir de um desenho.** Um mapa num papel, com o nome ao lado de cada coisa, passa a jogo.
- **As tuas imagens e sons**, se quiseres trocar os que lá estão.

![O jogo a correr: a aldeia, a floresta, a gruta e o castelo](demo/jogo.png)

## O que sai

- **Browser, telemóvel e Windows:** uma pasta pequena que abre com dois cliques, sem instalar nada, e vem pronta para o GitHub Pages. Joga-se com teclado, comando ou dedos.
- **Godot 4:** o mesmo jogo num projeto para continuares a programar, já preparado para fazer um programa de Windows.

Para o mostrares, o Exportar também leva imagens para a [Montra](https://github.com/goncalo-floro/easytp-showcase), que faz as capas, o vídeo e os textos.

## Usar

```bash
easytp install topdown
easytp topdown                        # abre a interface
easytp help topdown                   # os comandos todos
```

Ou sem a app:

```bash
npx github:goncalo-floro/easytp-topdown new desenho.jpg
```

## Para uma IA

Um ficheiro curto descreve o jogo todo. Está no [GUIDE.md](GUIDE.md), e um comando diz o que está mal sem ser preciso jogar.

<details>
<summary>Para quem mexe na ferramenta</summary>

- `ui/world.js` são as regras, `ui/core.js` confirma e resolve um jogo, `ui/art.js` desenha tudo ponto a ponto, `ui/play.js` é o ecrã. A interface está em `board.js`, `panels.js` e `app.js`.
- `bases/godot/src/world.gd` são as mesmas regras em Godot: o que mudar num lado muda no outro. `node tests/godot.mjs` joga o mesmo jogo nos dois e confirma que acaba igual.
- `node tests/command.mjs` testa o comando e joga os exemplos até ao fim, com um robô. `sh tests/own.sh` testa a interface com a ferramenta [Testes](https://github.com/goncalo-floro/easytp-tests), numa pasta ao lado desta.
- `node making/build.mjs` volta a fazer `bases/` e `extras/`. Quem lê os desenhos vem do [Rabisco](https://github.com/goncalo-floro/easytp-scribble), com `node making/drawing.mjs`.
- Letras: [Pixelify Sans](ui/fonts/OFL-Pixelify.txt) e [Overpass](ui/fonts/OFL-Overpass.txt), livres.

</details>
