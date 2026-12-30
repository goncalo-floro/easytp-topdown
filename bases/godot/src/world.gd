class_name World
extends RefCounted
## As regras do jogo, sem desenhar nada: por onde se anda, o que se apanha e o que dizem as pessoas.

signal happened(what: String, data: Dictionary)

const TILES := {
	".": {"ground": true}, " ": {"ground": true}, "#": {"solid": true, "kind": "wall"}, "T": {"solid": true, "kind": "tree"}, "R": {"solid": true, "kind": "rock"},
	"H": {"solid": true, "kind": "house"}, "~": {"solid": true, "kind": "water", "low": true}, ":": {"ground": true, "kind": "path"}, "=": {"ground": true, "kind": "bridge"},
	",": {"ground": true, "kind": "plants"}, "^": {"ground": true, "kind": "spikes"}, "P": {"thing": "start"}, "F": {"thing": "end"}, "o": {"thing": "coin"},
	"h": {"thing": "heart"}, "k": {"thing": "key"}, "L": {"thing": "lock"}, "c": {"thing": "chest", "holds": "5 coins"}, "b": {"thing": "block"}, "_": {"thing": "plate"},
	"G": {"thing": "gate"}, "w": {"thing": "enemy", "enemy": "w"}, "e": {"thing": "enemy", "enemy": "e"}, "s": {"thing": "enemy", "enemy": "s"},
}
const ENEMIES := {
	"w": {"move": "wander", "look": "slime", "health": 2, "speed": 1.4, "damage": 1},
	"e": {"move": "chase", "look": "bat", "health": 1, "speed": 2.3, "damage": 1},
	"s": {"move": "shoot", "look": "plant", "health": 3, "speed": 0, "damage": 1},
}
const DIRS := {"down": Vector2.DOWN, "up": Vector2.UP, "left": Vector2.LEFT, "right": Vector2.RIGHT}
const WORDS := {
	"pt": {"locked": "Está trancada. Falta a chave.", "shut": "Ainda falta fazer qualquer coisa.", "start": "Começar", "go": "Continuar", "again": "Jogar outra vez", "win": "Conseguiste!", "pause": "Pausa", "restart": "Começar do início", "none": "Ainda não tens missões.", "new": "Missão nova", "done": "Missão feita", "got": "Apanhaste"},
	"en": {"locked": "It's locked. You need the key.", "shut": "There's still something left to do.", "start": "Start", "go": "Continue", "again": "Play again", "win": "You did it!", "pause": "Paused", "restart": "Start over", "none": "You have no quests yet.", "new": "New quest", "done": "Quest complete", "got": "You got"},
	"es": {"locked": "Está cerrada. Falta la llave.", "shut": "Todavía queda algo por hacer.", "start": "Empezar", "go": "Continuar", "again": "Jugar otra vez", "win": "¡Lo conseguiste!", "pause": "Pausa", "restart": "Empezar de nuevo", "none": "Aún no tienes misiones.", "new": "Misión nueva", "done": "Misión cumplida", "got": "Has conseguido"},
	"fr": {"locked": "C'est fermé. Il te faut la clé.", "shut": "Il reste quelque chose à faire.", "start": "Commencer", "go": "Continuer", "again": "Rejouer", "win": "Tu as réussi !", "pause": "Pause", "restart": "Recommencer", "none": "Tu n'as pas encore de quête.", "new": "Nouvelle quête", "done": "Quête accomplie", "got": "Tu as obtenu"},
	"de": {"locked": "Verschlossen. Dir fehlt der Schlüssel.", "shut": "Es gibt noch etwas zu tun.", "start": "Start", "go": "Weiter", "again": "Noch einmal spielen", "win": "Geschafft!", "pause": "Pause", "restart": "Von vorn beginnen", "none": "Du hast noch keine Aufgaben.", "new": "Neue Aufgabe", "done": "Aufgabe erledigt", "got": "Du hast bekommen"},
}

var game: Dictionary
var state: Dictionary
var room: Dictionary
var size := Vector2i.ZERO
var cells: Array = []
var things: Array = []:
	set(value):
		things = value
		stops = null
var stops = null
var shots: Array = []
var hero: Dictionary
var from: Dictionary
var links: Dictionary
var talk = null
var time := 0.0
var shake := 0.0
var over := false
var away := false


func _init(description: Dictionary, saved = null) -> void:
	game = description
	links = _doors()
	var start := _start()
	var weapon: String = game.get("weapon", "sword")
	var most := clampi(int(game.get("hearts", 3)), 1, 12)
	state = {"room": start.room, "x": start.x, "y": start.y, "dir": "down", "hearts": most, "most": most, "coins": 0, "items": {}, "quests": {}, "gone": {}, "met": {}, "beat": {}, "has": {"sword": weapon in ["sword", "both"], "bow": weapon in ["bow", "both"]}}
	if saved is Dictionary and game.rooms.has(saved.get("room", "")):
		state.merge(saved, true)
	enter(state.room, int(state.x), int(state.y), state.dir)


# ---------- a descrição ----------
static func list(v) -> Array:
	return [] if v == null or (v is String and v == "") else v if v is Array else [v]

## "3 coins" ou "chave" → [quantos, o quê]
static func amount(text: String) -> Array:
	var parts := text.strip_edges().split(" ", false, 1)
	var many := parts.size() == 2 and parts[0].is_valid_int()
	var what := parts[1] if many else text.strip_edges()
	return [int(parts[0]) if many else 1, "coins" if what == "coin" else "key" if what == "keys" else what]

func meaning(letter: String) -> Dictionary:
	var own = game.get("legend", {}).get(letter)
	if own != null:
		for kind in ["npc", "sign", "chest", "item", "enemy", "lock"]:
			if own.has(kind):
				var out: Dictionary = own.duplicate()
				out.thing = kind
				if kind == "chest":
					out.holds = own.chest
				return out
		if own.has("tile"):
			var tile: Dictionary = own.duplicate()
			tile.merge(TILES[own.tile], true)
			return tile
	if letter >= "1" and letter <= "9":
		return {"thing": "door", "door": letter}
	return TILES.get(letter, {"solid": true, "kind": "wall"})

func enemy_of(id: String) -> Dictionary:
	var own: Dictionary = game.get("enemies", {}).get(id, {})
	var out: Dictionary = ENEMIES.get(own.get("from", id), ENEMIES.w).duplicate()
	out.merge(own, true)
	return out

static func letter_at(map: Array, x: int, y: int) -> String:
	return map[y][x] if y >= 0 and y < map.size() and x >= 0 and x < map[y].length() else ""

func _start() -> Dictionary:
	for id in game.rooms:
		for y in game.rooms[id].map.size():
			var x: int = game.rooms[id].map[y].find("P")
			if x >= 0:
				return {"room": id, "x": x, "y": y}
	return {"room": game.rooms.keys()[0], "x": 1, "y": 1}

## As portas: letras iguais encostadas são a mesma porta, e cada número está em dois sítios.
func _doors() -> Dictionary:
	var out := {}
	for id in game.rooms:
		var map: Array = game.rooms[id].map
		var seen := {}
		for y in map.size():
			for x in map[y].length():
				var c: String = map[y][x]
				if c < "1" or c > "9" or game.get("legend", {}).has(c) or seen.has(Vector2i(x, y)):
					continue
				var spots: Array = []
				var todo: Array = [Vector2i(x, y)]
				seen[Vector2i(x, y)] = true
				while todo:
					var at: Vector2i = todo.pop_back()
					spots.append(at)
					for d in DIRS.values():
						var next: Vector2i = at + Vector2i(d)
						if not seen.has(next) and letter_at(map, next.x, next.y) == c:
							seen[next] = true
							todo.append(next)
				if not out.has(c):
					out[c] = []
				out[c].append({"room": id, "cells": spots})
	return out

func _other(letter: String, id: String, at: Vector2i):
	var ends: Array = links.get(letter, [])
	for i in ends.size():
		if ends.size() == 2 and ends[i].room == id and at in ends[i].cells:
			return ends[1 - i]
	return null

func _open(letter: String) -> bool:
	var m := meaning(letter)
	return not m.get("solid", false) and not m.get("thing", "") in ["npc", "sign", "chest", "lock", "gate", "block"]

## A casa livre ao lado de uma porta, e para que lado se fica virado.
func _landing(end: Dictionary):
	var map: Array = game.rooms[end.room].map
	var h := map.size()
	var w: int = map.map(func(r): return r.length()).max()
	var best = null
	for cell in end.cells:
		for dir in DIRS:
			var at: Vector2i = cell + Vector2i(DIRS[dir])
			var c := letter_at(map, at.x, at.y)
			if c == "" or (c >= "1" and c <= "9") or c == "^":
				continue
			var shut: bool = meaning(c).get("thing", "") in ["lock", "gate"]
			if not shut and not _open(c):
				continue
			var score := (5.0 if shut else 0.0) + absf(at.x - w / 2.0) / w + absf(at.y - h / 2.0) / h + (2.0 if c in ["w", "e", "s"] else 0.0)
			if best == null or score < best.score:
				best = {"x": at.x, "y": at.y, "dir": dir, "score": score}
	return best


# ---------- entrar numa sala ----------
func save() -> Dictionary:
	var out := {"room": state.room, "x": from.x, "y": from.y, "dir": from.dir}
	for k in ["hearts", "most", "coins", "items", "quests", "gone", "met", "beat", "has"]:
		out[k] = state[k].duplicate(true) if state[k] is Dictionary else state[k]
	return out

func key(x: float, y: float) -> String:
	return "%s:%d,%d" % [state.room, roundi(x), roundi(y)]

func enter(id: String, x: float, y: float, dir: String) -> void:
	state.room = id
	room = game.rooms[id]
	size = Vector2i(room.map.map(func(r): return r.length()).max(), room.map.size())
	from = {"x": x, "y": y, "dir": dir}
	things = []
	shots = []
	cells = []
	away = false
	hero = {"at": Vector2(x, y), "dir": dir, "moving": false, "hurt": 0.0, "swing": 0.0, "cool": 0.0, "push": 0.0, "kick": Vector2.ZERO}
	for b in size.y:
		cells.append([])
		for a in size.x:
			var letter := letter_at(room.map, a, b)
			var m := meaning(letter if letter != "" else "#")
			cells[b].append({"ground": true} if m.has("thing") else m)
			if not m.has("thing") or m.thing == "start":
				continue
			var gone: bool = state.gone.has(key(a, b))
			if gone and not m.thing in ["chest", "gate"]:
				continue
			var t := m.duplicate()
			t.merge({"letter": letter, "at": Vector2(a, b), "home": Vector2(a, b)}, true)
			if m.thing == "enemy":
				var e := enemy_of(m.enemy)
				t.merge(e, true)
				var big: float = e.get("size", 2.0 if e.get("boss", false) else 1.0)
				t.merge({"thing": "enemy", "kind": m.enemy, "life": float(e.health), "full": float(e.health), "hurt": 0.0, "wait": 0.4 + randf() * 1.4, "go": Vector2.ZERO, "size": big, "kick": Vector2.ZERO, "left": false}, true)
				t.flies = t.look in ["bat", "ghost"]
				if big > 1:
					t.at += Vector2.ONE * (big - 1) / 2
			t.opened = gone
			things.append(t)
	for t in things: # quem vem do outro lado não fica preso
		if t.thing in ["lock", "gate"] and not t.opened and t.at == Vector2(x, y):
			state.gone[key(x, y)] = 1
			t.opened = true
	things = things.filter(func(t): return not (t.thing == "lock" and t.opened))
	_settle()
	happened.emit("room", {"id": id, "title": room.get("title", "")})


# ---------- por onde se anda ----------
func _blocks(t: Dictionary, who = null) -> bool:
	return t.thing in ["npc", "sign", "chest", "lock", "block"] or (t.thing == "gate" and not t.opened) or (who != null and who.get("thing", "") == "enemy" and t.thing == "door")

func solid_at(at: Vector2i, who = null) -> bool:
	if at.x < 0 or at.y < 0 or at.x >= size.x or at.y >= size.y:
		return true
	var c: Dictionary = cells[at.y][at.x]
	if c.get("solid", false) and not (who != null and who.get("flies", false) and c.get("low", false)):
		return true
	for t in _standing().get(at, []):
		if not is_same(t, who) and _blocks(t, who):
			return true
	return false

## O que pode tapar o caminho, por sítio: assim uma sala com milhares de coisas anda tão depressa como uma pequena.
func _standing() -> Dictionary:
	if stops == null:
		stops = {}
		for t in things:
			if t.thing in ["npc", "sign", "chest", "lock", "block", "gate", "door"]:
				stops.get_or_add(Vector2i(t.at.round()), []).append(t)
	return stops

func _fits(at: Vector2, r: float, who) -> bool:
	var e := 0.001
	var points := [Vector2(-r, -r * 0.6), Vector2(r - e, -r * 0.6), Vector2(-r, r - e), Vector2(r - e, r - e)]
	if r > 0.5:
		points.append_array([Vector2(0, -r * 0.6), Vector2(0, r - e), Vector2(-r, 0), Vector2(r - e, 0), Vector2.ZERO])
	for p in points:
		if solid_at(Vector2i((at + p).round()), who):
			return false
	return true

func _move(who: Dictionary, by: Vector2, r: float) -> bool:
	var moved := false
	var steps := maxi(1, ceili(maxf(absf(by.x), absf(by.y)) / 0.2))
	for i in steps:
		for part in [Vector2(by.x / steps, 0), Vector2(0, by.y / steps)]:
			if part != Vector2.ZERO and _fits(who.at + part, r, who):
				who.at += part
				moved = true
	return moved


# ---------- uma imagem do jogo ----------
func step(dt: float, pad: Vector2, act := false, shoot := false) -> void:
	if over:
		return
	time += dt
	shake = maxf(0, shake - dt)
	if talk != null:
		if act:
			next()
		return
	for k in ["hurt", "swing", "cool"]:
		hero[k] = maxf(0, hero[k] - dt)
	var speed: float = game.get("speed", 4.5) * (1.35 if state.has.get("boots", false) else 1.0)
	var way := pad.limit_length(1) if pad.length() > 0.2 else Vector2.ZERO
	hero.moving = way != Vector2.ZERO
	if hero.moving and hero.swing <= 0:
		if absf(way.x) > absf(way.y) + 0.01:
			hero.dir = "left" if way.x < 0 else "right"
		elif absf(way.y) > absf(way.x) + 0.01:
			hero.dir = "up" if way.y < 0 else "down"
	if hero.swing > 0.1:
		way = Vector2.ZERO
	var go: Vector2 = (way * speed + hero.kick) * dt
	hero.kick *= maxf(0, 1 - 9 * dt)
	var was: Vector2 = hero.at
	_move(hero, go, 0.3)
	var stuck: bool = hero.moving and was.distance_to(hero.at) < go.length() * 0.3
	if stuck: # encostado a uma esquina, escorrega para a abertura
		var cell := Vector2i(hero.at.round())
		var slide := speed * dt * 0.8
		if way.x != 0 and way.y == 0 and not solid_at(cell + Vector2i(int(signf(way.x)), 0), hero) and absf(hero.at.y - cell.y) > 0.02:
			_move(hero, Vector2(0, clampf(cell.y - hero.at.y, -slide, slide)), 0.3)
		if way.y != 0 and way.x == 0 and not solid_at(cell + Vector2i(0, int(signf(way.y))), hero) and absf(hero.at.x - cell.x) > 0.02:
			_move(hero, Vector2(clampf(cell.x - hero.at.x, -slide, slide), 0), 0.3)
	_push(stuck, dt)
	if act:
		_act()
	if shoot:
		_shoot()
	_touch()
	_live(dt)
	_fly(dt)
	_settle()

func _front(d := 0.8) -> Vector2:
	return hero.at + DIRS[hero.dir] * d

func _push(stuck: bool, dt: float) -> void:
	var ahead := Vector2i(_front().round())
	var block = null
	for t in things:
		if stuck and t.thing == "block" and Vector2i(t.at.round()) == ahead:
			block = t
	if block == null:
		hero.push = 0.0
		return
	hero.push += dt
	if hero.push < 0.25:
		return
	hero.push = 0.0
	var to := ahead + Vector2i(DIRS[hero.dir])
	if solid_at(to, block) or things.any(func(t): return t.thing in ["door", "end"] and Vector2i(t.at) == to):
		return
	block.at = Vector2(to)
	stops = null
	happened.emit("push", block)

## O botão: fala, abre ou, se não houver nada à frente, ataca.
func _act() -> void:
	var near = null
	var best := 0.75
	for t in things:
		if t.thing in ["npc", "sign", "chest", "lock"] and not (t.thing == "chest" and t.opened):
			var d: float = t.at.distance_to(_front(0.75))
			if d < best:
				best = d
				near = t
	if near != null:
		match near.thing:
			"npc": _meet(near)
			"sign": say(list(near.sign))
			"chest": _unpack(near)
			"lock": _unlock(near)
		return
	if not state.has.get("sword", false) or hero.cool > 0:
		return
	hero.swing = 0.22
	hero.cool = 0.32
	happened.emit("swing", {})
	var spot := _front(0.95)
	for t in things.duplicate():
		if t.thing == "enemy" and t.at.distance_to(spot) < 0.55 + t.size * 0.32:
			_strike(t, 1, DIRS[hero.dir])
	shots = shots.filter(func(p): return p.foe == null or p.at.distance_to(spot) >= 0.8)

func _shoot() -> void:
	if not state.has.get("bow", false) or hero.cool > 0:
		return
	hero.cool = 0.4
	shots.append({"at": hero.at + DIRS[hero.dir] * 0.5, "go": DIRS[hero.dir] * 9, "foe": null, "life": 1.0})
	happened.emit("shoot", {})

func _strike(t: Dictionary, n: int, dir: Vector2) -> void:
	if t.hurt > 0:
		return
	t.life -= n
	t.hurt = 0.3
	if not t.get("boss", false):
		t.kick = dir * 7
	happened.emit("hit", t)
	if t.life > 0:
		return
	t.gone = true
	if t.get("boss", false):
		state.gone[key(t.home.x, t.home.y)] = 1
	state.beat[t.kind] = state.beat.get(t.kind, 0) + 1
	happened.emit("beat", t)
	var drop: String = t.get("drops", ("heart" if randf() < 0.5 and state.hearts < state.most else "coins") if randf() < 0.3 else "")
	if drop != "":
		var a := amount(drop)
		var kind: String = {"coins": "coin", "heart": "heart", "key": "key"}.get(a[1], "item")
		things.append({"thing": kind, "item": a[1], "n": a[0], "drop": true, "at": t.home if solid_at(Vector2i(t.at.round()), t) else t.at, "home": t.home})

func _harm(n: int, by: Vector2) -> void:
	if hero.hurt > 0 or over:
		return
	state.hearts -= n
	hero.hurt = 1.0
	shake = 0.25
	if by != hero.at:
		hero.kick = (hero.at - by).normalized() * 7
	happened.emit("hurt", {})
	if state.hearts <= 0:
		happened.emit("lose", {})
		state.hearts = state.most
		enter(state.room, from.x, from.y, from.dir)
		hero.hurt = 1.5

## O que se apanha, pisa ou atravessa.
func _touch() -> void:
	var cell := Vector2i(hero.at.round())
	if cells[cell.y][cell.x].get("kind", "") == "spikes":
		_harm(1, hero.at)
	var door := false
	for t in things.duplicate():
		if t.get("gone", false):
			continue
		var d: float = t.at.distance_to(hero.at)
		if t.thing in ["coin", "heart", "key", "item"]:
			if d >= 0.65 or (t.thing == "heart" and state.hearts >= state.most):
				continue
			t.gone = true
			if not t.get("drop", false):
				state.gone[key(t.home.x, t.home.y)] = 1
			give("%d %s" % [t.get("n", 1), {"coin": "coins", "heart": "heart", "key": "key"}[t.thing]] if t.thing != "item" else t.item, t)
		elif t.thing == "lock" and d < 1.05 and hero.moving and _can(t):
			_unlock(t)
		elif t.thing == "door" and Vector2i(t.at) == cell:
			door = true
			if not away:
				continue
			var end = _other(t.door, state.room, cell)
			var to = _landing(end) if end != null else null
			if to == null:
				continue
			happened.emit("door", {"to": end.room})
			enter(end.room, to.x, to.y, to.dir)
			return
		elif t.thing == "end" and d < 0.6:
			if holds(game.get("end", {}).get("if")):
				win()
				return
			if not t.get("told", false):
				t.told = true
				say([game.get("end", {}).get("not", word("shut"))])
		elif t.thing == "end" and d > 1.2:
			t.told = false
	if not door:
		away = true
	things = things.filter(func(t): return not t.get("gone", false))

func win() -> void:
	over = true
	happened.emit("win", {"text": game.get("end", {}).get("text", "")})

func word(id: String) -> String:
	return WORDS.get(game.get("language", "en"), WORDS.en)[id]


# ---------- o que se tem ----------
func has(what: String) -> int:
	return state.coins if what == "coins" else int(state.items.get(what, 0))

## "doing flor, has 2 rosa, not done cabra"
func holds(text) -> bool:
	for one in ",".join(PackedStringArray(list(text))).split(",", false):
		var words: String = one.strip_edges()
		var no := words.begins_with("not ") or words.begins_with("no ")
		if no:
			words = words.substr(words.find(" ") + 1).strip_edges()
		var verb := words.get_slice(" ", 0)
		var a := amount(words.substr(verb.length() + 1))
		var yes := false
		match verb:
			"has": yes = has(a[1]) >= a[0]
			"doing", "done": yes = state.quests.get(a[1], "") == verb
			"met": yes = state.met.has(a[1])
			"beat": yes = state.beat.get(a[1], 0) >= a[0]
		if yes == no:
			return false
	return true

func give(text, by = null) -> void:
	for one in list(text):
		var a := amount(one)
		var item: Dictionary = game.get("items", {}).get(a[1], {})
		if a[1] == "coins":
			state.coins += a[0]
		elif a[1] == "heart":
			state.hearts = mini(state.most, state.hearts + a[0])
		else:
			state.items[a[1]] = has(a[1]) + a[0]
			var power: String = item.get("gives", "")
			if power in ["sword", "bow", "boots"]:
				state.has[power] = true
			elif power == "heart":
				state.most += 1
				state.hearts = state.most
		happened.emit("give", {"what": a[1], "n": a[0], "item": item, "from": by})

func take(text) -> void:
	for one in list(text):
		var a := amount(one)
		if a[1] == "coins":
			state.coins = maxi(0, state.coins - a[0])
		elif has(a[1]) > a[0]:
			state.items[a[1]] -= a[0]
		else:
			state.items.erase(a[1])

func _can(t: Dictionary) -> bool:
	var a := amount(t.get("lock", "key"))
	return has(a[1]) >= a[0]

func _unlock(t: Dictionary) -> void:
	if not _can(t):
		say([t.get("text", word("locked"))])
		return
	if not t.get("keep", false):
		take(t.get("lock", "key"))
	t.gone = true
	state.gone[key(t.home.x, t.home.y)] = 1
	things.erase(t)
	stops = null
	happened.emit("unlock", t)

func _unpack(t: Dictionary) -> void:
	t.opened = true
	state.gone[key(t.home.x, t.home.y)] = 1
	happened.emit("chest", t)
	give(t.holds, t)
	if t.has("text"):
		say(list(t.text))


# ---------- conversas ----------
func _meet(t: Dictionary) -> void:
	var to: Vector2 = hero.at - t.at
	t.face = ("left" if to.x < 0 else "right") if absf(to.x) > absf(to.y) else ("up" if to.y < 0 else "down")
	var says: Array = list(game.get("people", {}).get(t.npc, {}).get("says"))
	var last = null
	for i in says.size():
		var s: Dictionary = {"text": says[i]} if says[i] is String else says[i]
		if not holds(s.get("if")):
			continue
		var mark := "%s#%d" % [t.npc, i]
		if not s.has("give") or s.get("again", false) or not state.met.has(mark):
			_run(s, t, mark)
			state.met[t.npc] = 1
			return
		last = s
	if last != null:
		_run({"text": last.get("text", "")}, t, "")
	state.met[t.npc] = 1

func _run(entry: Dictionary, who, mark: String) -> void:
	var pages := list(entry.get("text"))
	if pages.is_empty() and not entry.has("ask"):
		_after(entry, who, mark)
		return
	talk = {"who": who, "mark": mark, "pages": pages if pages else [""], "page": 0, "entry": entry, "choice": 0, "options": entry.get("ask", {}).keys()}
	happened.emit("talk", talk)

func say(pages: Array) -> void:
	_run({"text": pages}, null, "")

func asking() -> bool:
	return talk != null and talk.options.size() > 0 and talk.page == talk.pages.size() - 1

func next(choice := -1) -> void:
	if talk == null:
		return
	var t: Dictionary = talk
	if t.page < t.pages.size() - 1:
		t.page += 1
		happened.emit("talk", t)
		return
	var picked = null
	var name := ""
	if asking():
		name = t.options[t.choice if choice < 0 else choice]
		picked = t.entry.ask[name]
	talk = null
	_after(t.entry, t.who, t.mark)
	if picked != null and not over:
		_run({"text": picked} if picked is String else picked, t.who, t.mark + "/" + name)
	if talk == null:
		happened.emit("quiet", {})

func _after(e: Dictionary, who, mark: String) -> void:
	var first: bool = not e.has("give") or e.get("again", false) or mark == "" or not state.met.has(mark)
	if e.has("take") and first:
		take(e.take)
	if e.has("give") and first:
		if mark != "":
			state.met[mark] = 1
		give(e.give, who)
	if e.get("heal", false):
		state.hearts = state.most
	if e.has("start") and not state.quests.has(e.start):
		state.quests[e.start] = "doing"
		happened.emit("quest", {"id": e.start, "now": "doing"})
	if e.has("done") and state.quests.get(e.done, "") != "done":
		state.quests[e.done] = "done"
		happened.emit("quest", {"id": e.done, "now": "done"})
	if e.get("leave", false) and who != null:
		state.gone[key(who.home.x, who.home.y)] = 1
		things.erase(who)
		stops = null
	if e.get("end", false):
		win()


# ---------- inimigos, tiros e portões ----------
func _live(dt: float) -> void:
	var me := hero
	for t in things.duplicate():
		if t.thing != "enemy" or t.get("gone", false):
			continue
		t.hurt = maxf(0, t.hurt - dt)
		var r := 0.8 if t.size > 1 else 0.3
		var to: Vector2 = me.at - t.at
		var d := maxf(to.length(), 0.001)
		if t.kick != Vector2.ZERO:
			_move(t, t.kick * dt, r)
			t.kick *= maxf(0, 1 - 9 * dt)
			if t.kick.length() < 0.3:
				t.kick = Vector2.ZERO
		var sees: bool = d < t.get("sight", 6)
		t.wait -= dt
		if t.move == "chase" and sees:
			t.go = to / d
		elif t.wait <= 0 and t.move != "shoot":
			t.wait = 0.6 + randf() * 1.4
			t.go = [Vector2.DOWN, Vector2.UP, Vector2.LEFT, Vector2.RIGHT, Vector2.ZERO].pick_random() * 0.7
		if t.speed > 0 and t.hurt <= 0 and not _move(t, t.go * t.speed * dt, r):
			t.wait = minf(t.wait, 0.1)
		if t.go.x != 0:
			t.left = t.go.x < 0
		if (t.move == "shoot" or t.get("shoots", false)) and sees:
			t.reload = t.get("reload", 1.2) - dt
			if t.reload <= 0:
				t.reload = t.get("every", 1.8)
				for a in ([-0.4, 0.0, 0.4] if t.get("boss", false) else [0.0]):
					shots.append({"at": t.at, "go": to.normalized().rotated(a) * 4, "foe": t, "life": 3.0})
				happened.emit("spit", t)
		if d < 0.35 + t.size * 0.3 and t.hurt <= 0:
			_harm(int(t.get("damage", 1)), t.at)
			if not is_same(hero, me):
				return

func _fly(dt: float) -> void:
	var me := hero
	for p in shots.duplicate():
		p.at += p.go * dt
		p.life -= dt
		var cell := Vector2i(p.at.round())
		var out := cell.x < 0 or cell.y < 0 or cell.x >= size.x or cell.y >= size.y
		if p.life <= 0 or out or (cells[cell.y][cell.x].get("solid", false) and not cells[cell.y][cell.x].get("low", false)) or _standing().get(cell, []).any(func(t): return not is_same(t, p.foe) and _blocks(t)):
			p.gone = true
		elif p.foe != null:
			if p.at.distance_to(me.at) < 0.45:
				p.gone = true
				_harm(int(p.foe.get("damage", 1)), p.at)
				if not is_same(hero, me):
					return
		else:
			for t in things:
				if t.thing == "enemy" and t.at.distance_to(p.at) < 0.3 + t.size * 0.3:
					p.gone = true
					_strike(t, 1, p.go.sign())
					break
	shots = shots.filter(func(p): return not p.get("gone", false))
	things = things.filter(func(t): return not t.get("gone", false))

## Os portões abrem com todas as placas carregadas. Sem placas, abrem quando não houver inimigos.
func _settle() -> void:
	var plates := things.filter(func(t): return t.thing == "plate")
	var gates := things.filter(func(t): return t.thing == "gate" and not t.opened)
	for p in plates:
		var was: bool = p.get("down", false)
		p.down = hero.at.round() == p.at or things.any(func(t): return t.thing in ["block", "enemy"] and t.at.round() == p.at)
		if p.down and not was:
			happened.emit("plate", p)
	if gates.is_empty():
		return
	if plates.any(func(p): return not p.down) if plates else things.any(func(t): return t.thing == "enemy"):
		return
	for g in gates:
		g.opened = true
		state.gone[key(g.home.x, g.home.y)] = 1
	happened.emit("gate", gates[0])
