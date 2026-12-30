// Encurta um registo comprido: fica só com o que explica o erro.
const ANSI = /\u001b\[[0-9;?]*[A-Za-z]/g, TIME = /^\uFEFF?(?:\d{4}-\d\d-\d\dT[\d:.]+Z?\s?)/;
const BAD = /\b(error|errors|fail(ed|ure|ing|s)?|assert\w*|exception|traceback|expected|received|actual|unexpected|cannot|can't|could not|not found|no such|undefined|denied|refused|timed? ?out|fatal|panic|unable|missing|invalid|falh\w+|erro|unresolved|intercepts|not (?:stable|visible|enabled|attached))\b|\w+(Error|Exception)\b|✗|✘|×|\bERR!/i;
const NOISE = /^\s*(at |\^+\s*$|~+|File ".*(site-packages|lib\/python)|\.\.\.<|npm (warn|notice)|##\[(group|endgroup|debug)|shell: |env:$|\s*[\w.-]+_(ROOT|LOCATION|PATH|DIR)[\w]*:|Run |raise |_\w+\(|\d+ × |self\.\w+,?$|[)\]}(]+,?$|A complete log|node:internal|Node\.js v)/i, GREEN = /\b0 (errors?|fail\w*|warnings?)\b|\b(no|without) errors?\b|^OK\b|--fail|fail-fast|error-?handl/i;

export function brief(log, most = 12) {
  const lines = log.split(/\r?\n/).map(l => l.replace(ANSI, "").replace(TIME, "").replace(/^##\[(error|command)\]/, "").trimEnd()).filter(l => l.trim()), keep = new Set();
  lines.forEach((l, i) => {
    if (!BAD.test(l) || NOISE.test(l) || GREEN.test(l)) return;
    if (/Process completed with exit code/.test(l)) return;
    keep.add(i);
    if (/\w(Error|Exception)\b.*:|^E\s/.test(l)) for (let n = i + 1; n < Math.min(lines.length, i + 4); n++) if (!NOISE.test(lines[n])) keep.add(n); // o que o explica vem a seguir
  });
  lines.forEach((l, i) => { const at = /File "((?!.*(?:site-packages|lib\/python|<frozen)).+)", line (\d+)/.exec(l); if (at) { keep.add(i); if (lines[i + 1] && !/^\s*File /.test(lines[i + 1])) keep.add(i + 1); } });
  if (!keep.size) for (let i = Math.max(0, lines.length - 5); i < lines.length; i++) keep.add(i);
  const out = [], counts = new Map();
  for (const i of [...keep].sort((a, b) => a - b)) { const text = lines[i].trim().replace(/\s+/g, " "), key = text.replace(/\d+/g, "#"); if (counts.has(key)) { counts.get(key).n++; continue; } const line = { text: text.length > 200 ? text.slice(0, 199) + "…" : text, n: 1 }; counts.set(key, line); out.push(line); }
  return out.slice(-most).map(l => l.n > 1 ? `${l.text} (×${l.n})` : l.text).join("\n");
}
