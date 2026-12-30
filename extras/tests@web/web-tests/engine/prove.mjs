// Estraga o site de propósito, uma coisa de cada vez, e vê se os testes dão por isso. Diz o que ninguém notou.
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { open } from "./serve.mjs";

const BIG = 60000;
// O que se troca no JavaScript: os enganos que acontecem mesmo a escrever
const SWAPS = [
  [/(?<![=<>!-])>(?![=>])/g, ">="], [/(?<![=<>])>=/g, ">"], [/(?<![<=!])<(?![=<!/a-zA-Z])/g, "<="], [/(?<!<)<=/g, "<"], [/===?/g, "!="], [/!==?/g, "=="], [/&&/g, "||"], [/\|\|/g, "&&"],
  [/(?<=[\w$)\]]\s?)\+(?=\s?[\w$(])(?!\+)/g, "-"], [/(?<=[\w$)\]]\s?)\*(?=\s?[\w$(])/g, "+"], [/(?<![\w$.#])([2-9]|[1-9]\d{1,3})(?![\w$.%])/g, m => String(+m + 1)], [/\btrue\b/g, "false"], [/\bfalse\b/g, "true"],
  [/\.trim\(\)/g, ""], [/\.toLowerCase\(\)/g, ""], [/\.includes\(/g, ".startsWith("], [/\w+\.preventDefault\(\);?/g, ""], [/\.toggle\(/g, ".add("], [/(?<==)!(?=[\w$(])/g, ""], [/\.(?:on\w+)=(?=\$?\(|\w+\.|\$)/g, null], [/\.sort\(/g, ".slice("], [/\bMath\.(min|max)\b/g, m => m.endsWith("min") ? "Math.max" : "Math.min"]
];
const valid = code => { try { new vm.Script(code); return true; } catch { return false; } };
/** Onde há textos e comentários, para não mexer neles. */
function quiet(code) { const out = []; for (const m of code.matchAll(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`/g)) out.push([m.index, m.index + m[0].length]); return at => out.some(([a, b]) => at >= a && at < b); }
function changes(file, text) {
  const parts = /\.html?$/i.test(file) ? [...text.matchAll(/<script(?![^>]*\b(?:src|type\s*=\s*["']?(?:application|importmap|speculation))\b)[^>]*>([\s\S]*?)<\/script>/gi)].map(m => [m.index + m[0].indexOf(">") + 1, m[1]]) : [[0, text]], out = [];
  for (const [from, code] of parts) { const skip = quiet(code), whole = valid(code); SWAPS.forEach(([find, to], kind) => { if (to === null) return; for (const m of code.matchAll(find)) { if (skip(m.index)) continue; const put = typeof to === "function" ? to(m[0]) : to, next = code.slice(0, m.index) + put + code.slice(m.index + m[0].length); if (whole && !valid(next)) continue;
    const a = Math.max(0, m.index - 14), b = m.index + m[0].length + 12, clip = t => t.replace(/\s+/g, " ").trim(); out.push({ file, kind, was: clip(code.slice(a, b)), now: clip(code.slice(a, m.index) + put + code.slice(m.index + m[0].length, b)), text: text.slice(0, from) + next + text.slice(from + code.length) }); } }); }
  return out;
}
/** files: os ficheiros que os testes abriram, com quem os abriu. attempt(url, nomes) diz se alguém deu por isso. */
export async function prove({ site, root, say, folder, users, attempt, workers, most = 30, limit = 90000 }) {
  const groups = []; // um ficheiro e um tipo de estrago de cada vez, para não serem todos iguais
  for (const [to, names] of users) { const inside = decodeURIComponent(to.split("?")[0]), file = [path.join(folder, inside), path.join(folder, inside, "index.html"), path.join(folder, `${inside}.html`)].find(f => existsSync(f) && statSync(f).isFile()); if (!file || /(^|[\\/])web-tests[\\/]/.test(path.relative(folder, file)) || !/\.(html?|m?js)$/i.test(file) || statSync(file).size > BIG || groups.some(g => g.file === file)) continue; const kinds = new Map(); for (const c of changes(path.relative(folder, file).split(path.sep).join("/"), readFileSync(file, "utf8"))) kinds.set(c.kind, [...(kinds.get(c.kind) ?? []), c]); if (kinds.size) groups.push({ file, names, kinds: [...kinds.values()] }); }
  const list = [], seen = new Map(); let all = 0; for (const g of groups) for (const k of g.kinds) all += k.length;
  for (let round = 0; list.length < most && round < 40; round++) for (const g of groups) { const kind = g.kinds[round % g.kinds.length], one = kind.shift(); if (!one) continue; const same = `${one.was}|${one.now}`; if ((seen.get(same) ?? 0) >= 2) continue; seen.set(same, (seen.get(same) ?? 0) + 1); if (list.length < most) list.push({ ...one, path: g.file, names: g.names }); }
  const missed = [], start = Date.now(), queue = [...list]; let done = 0;
  await Promise.all(Array.from({ length: workers }, async () => { for (let c; Date.now() - start < limit && (c = queue.shift());) { const at = await open(site, root, say, { file: c.path, text: c.text }); try { if (!await attempt(at.url, c.names, c.file)) missed.push(c); done++; } finally { at.close(); } } }));
  return { done, all, missed: missed.sort((a, b) => list.indexOf(a) - list.indexOf(b)) };
}
