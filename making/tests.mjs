// Traz da ferramenta Testes os testes que cada site leva. Uso: node making/tests.mjs [pasta do easytp-tests]
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url)), from = path.resolve(process.argv[2] ?? path.join(root, '..', 'easytp-tests')), to = path.join(root, 'extras', 'tests@web');
rmSync(to, { recursive: true, force: true });
cpSync(path.join(from, 'bases', 'web'), to, { recursive: true, filter: f => !/[\\/](node_modules|\.results)$|package-lock\.json$/.test(f) });
writeFileSync(path.join(to, 'web-tests', 'tests.json'), '{\n  "tests": []\n}\n'); // a lista de cada site faz-se em ui/export.js
cpSync(path.join(root, 'ui', 'player.js'), path.join(to, 'web-tests', 'player.js')); // o jogador automático, que o making/build.mjs também mantém igual
console.log(JSON.parse(readFileSync(path.join(from, 'tool.json'), 'utf8')).version);
