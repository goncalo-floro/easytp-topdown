// Confirma que todos os textos da interface têm tradução, e que não sobra nenhuma. Uso: node making/lang.mjs
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import '../ui/lang.js'; import '../ui/world.js'; import '../ui/core.js';

const root = fileURLToPath(new URL('..', import.meta.url)), used = new Set(), wrong = [];
// Os nomes das personagens, dos objetos, dos temas e das cores vêm aos pares
const pairs = [...['THEMES', 'PEOPLE', 'MONSTERS', 'ITEMS'].flatMap(k => Object.values(Core[k])), ...[...readFileSync(path.join(root, 'ui/base.js'), 'utf8').split('COLOR_NAMES = {')[1].split('};')[0].matchAll(/\["([^"]+)", "([^"]+)"\]/g)].map(m => [m[1], m[2]])];
const text = String.raw`("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')`;
const files = [...readdirSync(path.join(root, 'ui')).filter(f => f.endsWith('.js') && !['lang.js', 'tutorial.js', 'core.js', 'export.js', 'drawn.js', 'world.js', 'examples.js', 'art.js', 'play.js'].includes(f)).map(f => `ui/${f}`), 'site/host.js'];
for (const file of files) {
    const code = readFileSync(path.join(root, file), 'utf8').split('/** O README')[0]; // os guias só há em português e inglês
    const calls = code.match(/(?<![\w.$])(?:L|say)\((?=["'`])/g)?.length ?? 0, found = [...code.matchAll(new RegExp(String.raw`(?<![\w.$])(?:L|say)\(${text},\s*${text}`, 'g'))];
    if (calls !== found.length) wrong.push(`${file}: há ${calls - found.length} textos escritos de outra maneira`);
    for (const [, pt, en] of found.map(m => m.map(t => t.startsWith('"') ? JSON.parse(t) : t.replace(/^'|'$/g, '').replace(/\\(.)/g, '$1')))) {
        const key = Object.hasOwn(TEXTS, `${pt}|${en}`) ? `${pt}|${en}` : pt;
        used.add(key);
        const texts = TEXTS[key];
        if (texts?.length !== LANGS.length || texts.some(t => !t)) { wrong.push(`${file}: falta traduzir “${pt}”`); continue; }
        const marks = t => [...t.matchAll(/\{\w+\}/g)].map(m => m[0]).sort().join(), edges = t => /^\s/.test(t) + '|' + /\s$/.test(t);
        for (const t of [en, ...texts]) if (marks(t) !== marks(pt) || edges(t) !== edges(pt)) wrong.push(`${file}: “${t}” não bate certo com “${pt}”`);
    }
}
for (const [pt, en] of pairs) { const key = Object.hasOwn(TEXTS, `${pt}|${en}`) ? `${pt}|${en}` : pt; used.add(key); if (TEXTS[key]?.length !== LANGS.length) wrong.push(`falta traduzir “${pt}”`); }
for (const key of Object.keys(TEXTS)) if (!used.has(key)) wrong.push(`ui/lang.js: “${key}” já não se usa`);
console.log(wrong.length ? wrong.join('\n') : `${used.size} textos em ${LANGS.length + 2} línguas`);
process.exitCode = wrong.length ? 1 : 0;
