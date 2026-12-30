// Um robô que joga um jogo do princípio ao fim, só com os comandos de uma pessoa. Uso: node tests/bot.mjs jogo.json
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
await import("../ui/world.js"); await import("../ui/player.js");
export const { play } = Player;
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) { const r = play(JSON.parse(readFileSync(process.argv[2], "utf8"))); console.log(r.won, `${r.time} s`, r.log.filter(l => !["swing", "talk", "quiet", "meet", "hit", "room", "spit"].includes(l)).slice(-40).join(" ")); console.log(r.session.state.room, r.session.state.items, r.session.state.quests, r.session.state.hearts); }
