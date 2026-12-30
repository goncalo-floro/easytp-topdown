// Põe em bases/ e em extras/ o que se calcula a partir de ui/. Uso: node making/build.mjs
import { copyFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { png } from '../cli/png.mjs';
for (const name of ['world', 'core', 'art', 'play', 'examples', 'export']) await import(`../ui/${name}.js`);

const root = fileURLToPath(new URL('..', import.meta.url)), write = (file, data) => { const at = path.join(root, file); mkdirSync(path.dirname(at), { recursive: true }); writeFileSync(at, data); };
for (const f of ['world.js', 'play.js', 'play.css', 'fonts/pixelify-latin.woff2']) { mkdirSync(path.join(root, 'bases/web', path.dirname(f)), { recursive: true }); copyFileSync(path.join(root, 'ui', f), path.join(root, 'bases/web', f)); }
mkdirSync(path.join(root, 'extras/tests@web/web-tests'), { recursive: true }); copyFileSync(path.join(root, 'ui/player.js'), path.join(root, 'extras/tests@web/web-tests/player.js'));
copyFileSync(path.join(root, 'ui/fonts/OFL-Pixelify.txt'), path.join(root, 'bases/web/fonts/OFL.txt'));
for (const base of Export.BASES) for (const [file, data] of Object.entries(Export.docs(base, '{{nome}}', pt => pt, base === 'web'))) write(`bases/${base}/${file}`, data);
// Os exemplos, para quem cria sem abrir a interface
for (const base of Export.BASES) {
    rmSync(path.join(root, `extras/kind@${base}`), { recursive: true, force: true });
    for (const kind of Object.keys(Examples.KINDS)) for (const [file, value] of Object.entries(Export.build({ ...Examples.make(kind, 'pt'), name: '{{nome}}' }, base))) write(`extras/kind@${base}/${kind}/${file}`, value.sheet ? png(value.sheet) : value);
}
