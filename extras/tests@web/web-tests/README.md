# Testes do site

Põe a pasta `web-tests` e a pasta `.github` dentro da pasta do teu projeto.

- **Sem fazer nada:** a cada push, o GitHub abre o site no Chrome, no Firefox e no motor do Safari, e diz na página **Actions** o que falhou, com imagens.
- **No teu computador:** com o [Node](https://nodejs.org) instalado, `node web-tests/run.mjs`. Na primeira vez instala o que precisa.
- **Com uma IA:** diz-lhe para ler o `web-tests/AGENTS.md`. Escreve os testes em poucas linhas, e gasta pouco a ler as respostas.

Os testes estão em `web-tests/tests.json`. Também podes abrir esse ficheiro outra vez na ferramenta.

## Onde está o site

Descobre-se sozinho: `npm run build`, se existir, ou a pasta que tem o `index.html`. Se não der, diz em `tests.json`:

| `"site"` | |
|---|---|
| `{ "folder": "public" }` | uma pasta |
| `{ "build": "npm run build", "folder": "dist" }` | uma pasta que se faz com um comando |
| `{ "start": "npm run dev", "url": "http://localhost:5173" }` | um programa que fica a correr |
| `{ "url": "https://exemplo.pt" }` | um site que já está na internet |
