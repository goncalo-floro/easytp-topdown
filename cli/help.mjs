// A ajuda no terminal, igual em todas as ferramentas easytp. O que ela diz está no tool.json: "can" e "commands". O easytp mostra o mesmo.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';

const portuguese = /^pt/i.test(process.env.EASY_TEMPLATES_LANG || process.env.LC_ALL || process.env.LANG || Intl.DateTimeFormat().resolvedOptions().locale), say = (pt, en) => portuguese ? pt : en, words = v => typeof v === 'string' ? v : v ? v[portuguese ? 'pt' : 'en'] ?? v.en ?? Object.values(v)[0] : '';
const table = rows => { const wide = Math.min(34, Math.max(0, ...rows.map(([a]) => a.length))); return rows.map(([a, b]) => a.length > wide ? `  ${a}\n  ${' '.repeat(wide)}  ${b}` : `  ${a.padEnd(wide)}  ${b}`).join('\n'); };
const near = (name, all) => { const cost = (a, b) => { let row = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next.push(Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] !== b[j - 1]))); row = next; } return row.at(-1); }, [best] = all.map(n => [n, cost(name.toLowerCase(), n)]).sort((a, b) => a[1] - b[1]); return best && best[1] <= Math.max(1, name.length / 3) ? best[0] : ''; };

/**
 * root: a pasta da ferramenta. guides: { "": [português, inglês], "3d": [...] }, os ficheiros do guia completo.
 * options: as do parseArgs. Se for pedida ajuda, mostra-a e acaba. Senão devolve { values, positionals }.
 */
export function start(root, guides, options) {
    const read = f => readFileSync(path.join(root, f), 'utf8'), tool = JSON.parse(read('tool.json')), pack = JSON.parse(read('package.json')), all = tool.commands, repo = pack.repository;
    const called = process.env.EASYTP_COMMAND || (/[\\/]node_modules[\\/]/.test(process.argv[1] ?? '') ? `npx -y ${repo}` : `node ${path.basename(Object.values(pack.bin)[0])}`), out = text => { process.stdout.write(`${text.trimEnd()}\n`); process.exit(process.exitCode ?? 0); }, stop = text => { console.error(text); process.exit(1); };
    const uses = (name, c) => [name, words(c.use)].filter(Boolean).join(' ');
    const guide = which => { const [pt, en] = guides[which]; return read(portuguese || !existsSync(path.join(root, en)) ? pt : en); };
    const front = () => [`${words(tool.name)} ${tool.version}`, words(tool.description), '', say('O que dá para fazer', 'What you can do'), ...tool.can.map(c => `  - ${words(c)}`), '', say('Comandos', 'Commands'), table(Object.entries(all).map(([n, c]) => [uses(n, c), words(c.about)])), '', say('Para começar', 'To start'), ...Object.entries(all).filter(([, c]) => c.first).sort(([a], [b]) => (b === 'example') - (a === 'example')).map(([, c]) => `  ${called} ${words(c.examples[0])}`), '', say('Mais ajuda', 'More help'), table([[`${called} help ${Object.keys(all)[0]}`, say('as opções e exemplos de um comando', "one command's options and examples")], ...Object.keys(guides).map(g => [`${called} help ${g || say('guia', 'guide')}`, g ? say(`o guia ${g.toUpperCase()}`, `the ${g.toUpperCase()} guide`) : say('o guia completo, com o formato do ficheiro', 'the full guide, with the file format')])]), '', `${say('Com o rato, sem terminal', 'With the mouse, no terminal')}: ${pack.homepage}`].join('\n');
    const about = name => { const c = all[name], o = Object.entries(c.options ?? {}); return [words(c.about), '', `${say('Uso', 'Usage')}: ${called} ${uses(name, c)}${o.length ? say(' [opções]', ' [options]') : ''}`, ...(c.more ? ['', words(c.more)] : []), ...(o.length ? ['', say('Opções', 'Options'), table(o.map(([k, v]) => [[k, words(v.arg)].filter(Boolean).join(' '), words(v.about)]))] : []), '', say('Exemplos', 'Examples'), ...c.examples.map(e => `  ${called} ${words(e)}`)].join('\n'); };
    const unknown = name => { const like = near(name, Object.keys(all)); stop(say(`Não conheço o comando “${name}”.${like ? ` Querias dizer ${like}?` : ''} Há ${Object.keys(all).join(', ')} e help.\n${called} help mostra o que cada um faz.`, `Unknown command “${name}”.${like ? ` Did you mean ${like}?` : ''} There are ${Object.keys(all).join(', ')} and help.\n${called} help shows what each one does.`)); };

    const args = process.argv.slice(2), [first, second = ''] = args;
    if (['--version', '-v', 'version'].includes(first)) out(`${words(tool.name)} ${tool.version}`);
    if (['help', '--help', '-h'].includes(first) || !args.length) { const what = second.replace(/^--?/, ''); if (!what || what === 'help') out(front()); if (/^(guide|guia)$/i.test(what) || /^all$/i.test(what) && !all.all) out(guide(guides[args[2]] ? args[2] : '')); if (guides[what.toLowerCase()]) out(guide(what.toLowerCase())); all[what] ? out(about(what)) : unknown(what); }
    if (!first.startsWith('-') && !all[first]) unknown(first);
    if (args.some(a => a === '--help' || a === '-h')) out(all[first] ? about(first) : front());
    try { return parseArgs({ args, allowPositionals: true, options }); } catch (e) {
        const [, bad = ''] = /'(-[^' ]*)/.exec(e.message) ?? []; stop(`${e.code === 'ERR_PARSE_ARGS_UNKNOWN_OPTION' ? say(`Não conheço a opção ${bad}.`, `Unknown option ${bad}.`) : say(`Falta ou sobra um valor em ${bad}.`, `A value is missing or not needed in ${bad}.`)} ${say('Vê as que há com', 'See the options with')}: ${called} help ${all[first] ? first : ''}`.trim());
    }
}
