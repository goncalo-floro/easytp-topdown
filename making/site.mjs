// Monta o site da ferramenta numa pasta. Uso: node making/site.mjs PASTA
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url)), out = path.resolve(process.argv[2] ?? 'site-pronto');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const part of ['ui', 'bases', 'extras', 'site', 'tool.json']) cpSync(path.join(root, part), path.join(out, part), { recursive: true });
const files = ['bases', 'extras'].flatMap(part => readdirSync(path.join(root, part), { recursive: true, withFileTypes: true })
    .filter(f => f.isFile() && f.name !== '.DS_Store' && !/node_modules/.test(f.parentPath)).map(f => path.relative(root, path.join(f.parentPath, f.name)).split(path.sep).join('/')));
writeFileSync(path.join(out, 'files.json'), JSON.stringify(files.sort()));
writeFileSync(path.join(out, '.nojekyll'), '');

const tool = JSON.parse(readFileSync(path.join(root, 'tool.json'), 'utf8'));
const policy = "default-src 'self' data: blob:; img-src 'self' data: blob:; script-src 'self'; style-src 'self' 'unsafe-inline'; form-action 'none'";
const page = readFileSync(path.join(root, 'ui', 'index.html'), 'utf8')
    .replace('<meta charset="utf-8">', `<meta charset="utf-8">\n  <meta http-equiv="Content-Security-Policy" content="${policy}">\n  <base href="ui/">\n  <meta name="description" content="${tool.description.pt}">\n  <link rel="icon" href="../site/icon.svg">`)
    .replace('<link rel="stylesheet" href="style.css">', '<link rel="stylesheet" href="style.css">\n  <link rel="stylesheet" href="../site/host.css">')
    .replace('<script src="easytp.js">', '<script src="../site/host.js"></script>\n  <script src="../site/translate.js" defer></script>\n  <script src="easytp.js">');
if (!page.includes('host.js') || !page.includes('<base')) throw new Error('O ui/index.html mudou e já não encaixa aqui.');
writeFileSync(path.join(out, 'index.html'), page);
console.log(`${files.length} ficheiros em ${out}`);
