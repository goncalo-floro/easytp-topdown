// Traz da ferramenta Rabisco o que lê um desenho. Uso: node making/drawing.mjs ../easytp-scribble
import { copyFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const from = path.resolve(process.argv[2] ?? '../easytp-scribble'), to = fileURLToPath(new URL('..', import.meta.url));
for (const name of ['weights-1.js', 'weights-2.js', 'letters.js', 'words.js', 'reader.js']) copyFileSync(path.join(from, 'ui', name), path.join(to, 'ui', 'drawing', name));
for (const name of ['image.mjs', 'jpeg.cjs']) copyFileSync(path.join(from, 'cli', name), path.join(to, 'cli', name)); // para o comando
