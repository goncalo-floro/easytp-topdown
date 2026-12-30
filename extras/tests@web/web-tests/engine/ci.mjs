// O que aconteceu no GitHub, em poucas linhas: espera pelo fim e diz só o que falhou.
import { execFileSync } from "node:child_process";
import { brief } from "./brief.mjs";

const sleep = ms => new Promise(r => setTimeout(r, ms));
export async function ci(root, say, wait = 1500) {
  const git = (...a) => execFileSync("git", a, { cwd: root, encoding: "utf8" }).trim(); let sha, repo;
  try { sha = git("rev-parse", "HEAD"); repo = /[/:]([^/:]+\/[^/]+?)(?:\.git)?\/?$/.exec(git("remote", "get-url", "origin"))[1]; } catch { throw new Error(say("Isto não é um repositório do GitHub", "This isn't a GitHub repository")); }
  let tool = true; try { execFileSync("gh", ["--version"], { stdio: "ignore" }); } catch { tool = false; }
  const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN;
  const api = async (where, raw) => {
    if (tool) try { const t = execFileSync("gh", ["api", where], { cwd: root, encoding: "utf8", maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "pipe"] }); return raw ? t : JSON.parse(t); } catch (e) { throw new Error(brief(String(e.stderr || e.message), 2)); }
    const r = await fetch(`https://api.github.com/${where}`, { headers: { accept: "application/vnd.github+json", ...(token && { authorization: `Bearer ${token}` }) } }); if (!r.ok) throw new Error(`GitHub: ${r.status}`); return raw ? r.text() : r.json();
  };
  const end = Date.now() + wait * 1000; let runs = [];
  for (let quiet = 0; ;) { // corridas novas podem demorar uns segundos a aparecer
    runs = (await api(`repos/${repo}/actions/runs?head_sha=${sha}&per_page=50`)).workflow_runs.filter(r => r.conclusion !== "skipped");
    if (runs.length && runs.every(r => r.status === "completed")) break;
    if (!runs.length && ++quiet > 6) return { ok: true, text: say(`Nada a correr no GitHub para ${sha.slice(0, 7)}. Já fizeste push?`, `Nothing running on GitHub for ${sha.slice(0, 7)}. Did you push?`) };
    if (Date.now() > end) return { ok: false, text: say("Ainda está a correr", "Still running") };
    await sleep(runs.length ? 10000 : 4000);
  }
  const bad = runs.filter(r => !["success", "neutral"].includes(r.conclusion)), out = [];
  for (const run of bad) for (const job of (await api(`repos/${repo}/actions/runs/${run.id}/jobs?per_page=100`)).jobs.filter(j => !["success", "skipped", "neutral", null].includes(j.conclusion))) {
    const step = job.steps?.find(s => s.conclusion === "failure")?.name; let notes = [];
    try { notes = (await api(`repos/${repo}/check-runs/${job.id}/annotations`)).filter(a => a.annotation_level === "failure" && !/^Process completed with exit code/.test(a.message)).map(a => a.message); } catch { /* sem notas */ }
    out.push(`${say("FALHOU", "FAILED")} ${run.name}${job.name === run.name ? "" : ` › ${job.name}`}${step ? ` › ${step}` : ""}${job.conclusion === "failure" ? "" : ` (${job.conclusion})`}`);
    out.push((notes.length ? notes.join("\n") : brief(await api(`repos/${repo}/actions/jobs/${job.id}/logs`, true).catch(e => e.message))).replace(/^/gm, "  "));
  }
  return bad.length ? { ok: false, text: out.join("\n") } : { ok: true, text: `OK ${sha.slice(0, 7)}: ${runs.map(r => r.name).join(", ")}` };
}
