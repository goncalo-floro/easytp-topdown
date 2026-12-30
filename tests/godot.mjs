// O projeto Godot abre, e repete lá os comandos do robô: tem de acabar da mesma maneira. Uso: GODOT=caminho node tests/godot.mjs
import assert from "node:assert/strict"; import { spawnSync } from "node:child_process"; import { mkdtempSync, writeFileSync, readFileSync } from "node:fs"; import { tmpdir } from "node:os"; import path from "node:path"; import { fileURLToPath } from "node:url";
import { play } from "./bot.mjs"; await import("../ui/core.js"); await import("../ui/examples.js");
const root = fileURLToPath(new URL("..", import.meta.url)), home = mkdtempSync(path.join(tmpdir(), "topdown-")), godot = (dir, ...a) => { const r = spawnSync(process.env.GODOT ?? "godot", ["--headless", "--path", dir, ...a], { encoding: "utf8", timeout: 120000 }); return r.stdout + r.stderr; };
const REPLAY = `extends SceneTree
func _init() -> void:
	var game = JSON.parse_string(FileAccess.get_file_as_string("res://data/game.json"))
	var w = load("res://src/world.gd").new(game)
	w.state.most = 60
	w.state.hearts = 60
	for t in JSON.parse_string(FileAccess.get_file_as_string("res://tape.json")):
		w.step(1 / 30.0, Vector2(t[0], t[1]), t[2], t[3])
	print("END ", JSON.stringify({"over": w.over, "room": w.state.room, "coins": w.state.coins, "quests": w.state.quests, "items": w.state.items}))
	quit()
`;
for (const kind of ["adventure", "maze", "arena"]) {
  const game = Examples.make(kind, "pt"); if (kind === "adventure") game.legend.K = { item: "sino" }; if (kind === "maze") game.legend.Z = { item: "coroa" }; if (kind === "arena") game.legend.V = { item: "key" }; delete game.enemies; for (const [l, d] of Object.entries(game.legend)) if (d.enemy) game.legend[l] = { tile: "." }; for (const r of Object.values(game.rooms)) r.map = r.map.map(m => m.replace(/[wes]/g, ".")); // sem inimigos não há acaso
  writeFileSync(path.join(home, "g.json"), JSON.stringify(game)); const made = spawnSync("node", [path.join(root, "topdown.mjs"), "new", path.join(home, "g.json"), home, "--base", "godot"], { encoding: "utf8" }); const dir = made.stdout.trim().split("\n").at(-1); assert.equal(made.status, 0, made.stderr);
  const mine = play(game); assert.ok(mine.won, kind); writeFileSync(path.join(dir, "tape.json"), JSON.stringify(mine.tape)); writeFileSync(path.join(dir, "replay.gd"), REPLAY); godot(dir, "--import"); const check = godot(dir, "--", "--check"); assert.match(check, /OK: \d rooms/, check); assert.doesNotMatch(check, /SCRIPT ERROR|Parse Error/, check);
  const out = godot(dir, "--script", "res://replay.gd"), end = JSON.parse(/^END (.*)$/m.exec(out)?.[1] ?? "null"), s = mine.session.state; assert.ok(end, out); assert.deepEqual({ ...end, coins: +end.coins }, { over: true, room: s.room, coins: s.coins, quests: s.quests, items: s.items }, kind); console.log(`OK ${kind}: ${mine.tape.length} passos iguais nos dois`);
}
