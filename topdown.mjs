#!/usr/bin/env node
// Faz um jogo visto de cima sem abrir a interface. Uso: node topdown.mjs help
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { png } from "./cli/png.mjs";
for (const f of ["world", "core", "art", "play", "examples", "export"]) await import(`./ui/${f}.js`);

const ROOT = path.dirname(fileURLToPath(import.meta.url)), TOOL = JSON.parse(readFileSync(path.join(ROOT, "tool.json"), "utf8")), portuguese = /^pt/i.test(process.env.LC_ALL || process.env.LANG || Intl.DateTimeFormat().resolvedOptions().locale), say = (pt, en) => portuguese ? pt : en, stop = text => { console.error(text); process.exit(1); };
const { values, positionals: [command = "help", file, where] } = parseArgs({ allowPositionals: true, options: { help: { type: "boolean", short: "h" }, base: { type: "string" }, name: { type: "string" }, names: { type: "string", multiple: true }, "no-tests": { type: "boolean" } } });
const folderName = name => String(name).replace(/[<>:"/\\|?*\u0000-\u001f]+/g, " ").replace(/\s+/g, " ").replace(/^[. ]+|[. ]+$/g, "").replace(/^(con|prn|aux|nul|com\d|lpt\d)$/i, "$1 1").slice(0, 80).trim();

/** Diz o que está mal e pára se for grave. */
function inspect(game, quiet) { const list = Core.check(game, say); for (const e of list) (quiet && e.warn ? () => {} : console.error)(`${e.warn ? say("aviso", "warning") : say("erro", "error")}  ${e.at}: ${e.text}`); if (list.some(e => !e.warn)) process.exit(1); return list; }
function load(from) { if (!from || !existsSync(from)) stop(say(`Não encontro ${from ?? "a descrição"}`, `Can't find ${from ?? "the description"}`)); try { return Export.parse(readFileSync(from, "utf8")); } catch (e) { stop(`${from}: ${e.message}`); } }
async function draw(from) {
  if (!from || !existsSync(from)) stop(say(`Não encontro ${from ?? "o desenho"}`, `Can't find ${from ?? "the drawing"}`)); const { picture } = await import("./cli/image.mjs"); for (const p of ["weights-1", "weights-2", "letters", "words", "reader"]) await import(`./ui/drawing/${p}.js`); await import("./ui/drawn.js");
  let image; try { image = picture(readFileSync(from)); } catch { stop(say(`Não consigo ler ${from}. Dá um PNG ou um JPG`, `Can't read ${from}. Give a PNG or a JPG`)); }
  const as = Object.fromEntries((values.names ?? []).flatMap(n => n.split(",")).map(n => n.split("=").map(t => t.trim())).filter(p => p.length === 2)), made = Drawn.build(Reader.read(Reader.straighten(image), { words: Drawn.words() }), { lang: portuguese ? "pt" : "en", name: values.name, as: Object.fromEntries(Object.entries(as).map(([n, l]) => [n, l.length === 1 || l === "npc" || l === "door" ? l : Words.meaning(l, Drawn.WORDS)])), say });
  if (!made) stop(say("Não encontrei nada neste desenho. Experimenta uma imagem com mais luz, ou com traços mais fortes", "I found nothing in this drawing. Try a picture with more light, or stronger lines")); const [room] = Object.values(made.game.rooms); console.log(room.map.join("\n")); console.log(Object.entries(made.kinds).filter(([, l]) => l).map(([n, l]) => `${n} = ${l}`).join(", "));
  if (made.unknown.length) console.error(say(`aviso  não sei o que são: ${made.unknown.join(", ")}. Diz com --names "${made.unknown[0]}=w"`, `warning  I don't know what these are: ${made.unknown.join(", ")}. Say with --names "${made.unknown[0]}=w"`)); if (made.doubts.length) console.error(say(`aviso  li mal: ${made.doubts.join(", ")}`, `warning  hard to read: ${made.doubts.join(", ")}`)); return made.game;
}
const write = (target, files, beside) => { for (const [name, v] of Object.entries(files)) { const to = path.join(target, name); mkdirSync(path.dirname(to), { recursive: true }); if (v.sheet) writeFileSync(to, png(v.sheet)); else if (v.media) { const from = path.resolve(beside, v.media); if (!existsSync(from)) stop(say(`Não encontro ${from}`, `Can't find ${from}`)); if (from !== to) cpSync(from, to); } else writeFileSync(to, v); } };
const all = folder => readdirSync(folder, { recursive: true }).filter(f => !/node_modules|\.results|(^|[\\/])\.godot/.test(f) && statSync(path.join(folder, f)).isFile());

if (values.help || command === "help") console.log(readFileSync(path.join(ROOT, "GUIDE.md"), "utf8"));
else if (command === "example") { const kind = file ?? "adventure"; if (!Examples.KINDS[kind]) stop(say(`Há estes exemplos: ${Object.keys(Examples.KINDS).join(", ")}`, `There are these examples: ${Object.keys(Examples.KINDS).join(", ")}`)); console.log(Core.text({ ...Examples.make(kind, portuguese ? "pt" : "en"), ...(values.name && { name: values.name }) }).trimEnd()); }
else if (command === "check") { const game = load(file); inspect(game); const r = Core.solve(game); console.log(`OK: ${Object.keys(game.rooms).length} ${say("salas", "rooms")}${r.won ? say(". Dá para acabar o jogo", ". The game can be finished") : ""}`); if (r.order.length) console.log(`${say("Um caminho", "One way")}: ${r.order.map(o => `${o.room} ${o.who ?? o.what}`).join(" > ")}`); }
else if (command === "draw") { const game = await draw(file), to = where ?? "game.json"; if (existsSync(to)) stop(say(`Já existe ${to}`, `${to} already exists`)); writeFileSync(to, Core.text(game)); inspect(game); console.log(to); }
else if (command === "new") {
  const game = /\.(png|jpe?g)$/i.test(file ?? "") ? await draw(file) : load(file), base = values.base ?? "web", tested = base === "web" && !values["no-tests"]; if (values.name) game.name = values.name; if (!Export.BASES.includes(base)) stop(say(`--base tem de ser ${Export.BASES.join(" ou ")}`, `--base must be ${Export.BASES.join(" or ")}`)); inspect(game);
  const name = folderName(game.name) || say("O meu jogo", "My game"), target = path.resolve(where ?? ".", name), tl = game.language === "pt" ? pt => pt : (pt, en) => en; if (existsSync(target)) stop(say(`Já existe ${target}. Para o atualizar: node topdown.mjs update ${file} "${target}"`, `${target} already exists. To update it: node topdown.mjs update ${file} "${target}"`));
  for (const from of [path.join(ROOT, "bases", base), ...(tested ? [path.join(ROOT, "extras", "tests@web")] : [])]) for (const f of all(from)) { const to = path.join(target, f), data = readFileSync(path.join(from, f)); mkdirSync(path.dirname(to), { recursive: true }); writeFileSync(to, /\.(woff2|png)$/.test(f) ? data : data.toString("utf8").replaceAll("{{nome}}", game.name.replace(/["\\]/g, "'"))); }
  write(target, { ...Export.build(game, base), ...Export.docs(base, game.name, tl, tested), ...(tested && { "web-tests/tests.json": Export.tests(game, say) }), ".easytp.json": JSON.stringify({ tool: TOOL.id, version: TOOL.version, base }, null, 2) + "\n" }, path.dirname(path.resolve(file))); console.log(target);
} else if (command === "update") {
  const target = path.resolve(where ?? file ?? "."), base = [["web", "game.js"], ["godot", "data/game.json"]].find(([, f]) => existsSync(path.join(target, f))); if (!base) stop(say(`${target} não é um jogo feito com esta ferramenta`, `${target} isn't a game made with this tool`)); const from = where ? file : path.join(target, base[1]), game = load(from); inspect(game);
  const files = Export.build(game, base[0]), known = new Set(Object.keys(files)); for (const f of existsSync(path.join(target, "assets")) ? readdirSync(path.join(target, "assets")) : []) if (known.has(`assets/${f}`)) delete files[`assets/${f}`]; else if (/^(npc|item|enemy|tiles)-.*\.png$/.test(f)) rmSync(path.join(target, "assets", f)); // o que a pessoa trocou fica como está
  write(target, files, where ? path.dirname(path.resolve(file)) : target); console.log(target);
} else stop(say(`Não conheço “${command}”. Há new, check, draw, update, example e help.`, `Unknown “${command}”. There are new, check, draw, update, example and help.`));
