extends Node2D
## O ecrã, os comandos e os menus. As regras estão em world.gd, e tudo o que é do jogo em data/game.json.

const N := 16.0
const ORDER := ["ground0", "ground1", "ground2", "ground3", "path", "bridge", "plants0", "plants1", "spikes", "water0", "water1", "shore", "wallTop", "wallFront", "tree", "rock", "roof", "roofEdge", "houseWall", "houseWindow", "door", "lock", "gate", "gateOpen", "plate", "plateDown", "block", "chest", "chestOpen", "sign", "end", "stairs"]
const SAVE := "user://save.json"
const INK := Color("2a2233")
const CREAM := Color("fff8e6")
const BERRY := Color("a5264f")
const KEYS := {"left": [KEY_LEFT, KEY_A], "right": [KEY_RIGHT, KEY_D], "up": [KEY_UP, KEY_W], "down": [KEY_DOWN, KEY_S]}

var game: Dictionary
var world: World
var playing := false
var act := false
var shoot := false
var pictures := {}
var sounds := {}
var bits: Array = []
var stick := Vector2.ZERO
var stick_finger := -1
var fingers := false
var shown := ""
@onready var hud := HBoxContainer.new()
@onready var toast := Label.new()
@onready var talk := PanelContainer.new()
@onready var menu := CenterContainer.new()
@onready var touch := Control.new()
@onready var light := CanvasModulate.new()
@onready var lamp := PointLight2D.new()


func _ready() -> void:
	game = JSON.parse_string(FileAccess.get_file_as_string("res://data/game.json"))
	RenderingServer.set_default_clear_color(Color("17131f"))
	for k in game.get("sounds", {}):
		var player := AudioStreamPlayer.new()
		player.stream = load("res://" + game.sounds[k])
		player.volume_db = -8.0 if k == "music" else 0.0
		if k == "music":
			player.finished.connect(player.play)
		add_child(player)
		sounds[k] = player
	_build()
	if "--check" in OS.get_cmdline_user_args():
		_check()
		return
	_title()


# ---------- imagens ----------
static func file_of(what: String) -> String:
	var from := "áàâãäéèêëíìîïóòôõöúùûüçñ"
	var to := "aaaaaeeeeiiiiooooouuuucn"
	var out := ""
	var line := false
	for c in what.to_lower():
		var i := from.find(c)
		var n := to[i] if i >= 0 else c
		var plain := (n >= "a" and n <= "z") or (n >= "0" and n <= "9") or n in ["-", "_"]
		if plain:
			out += n
		elif not line:
			out += "-"
		line = not plain
	return out + ".png"

func picture(what: String) -> Texture2D:
	if not pictures.has(what):
		var own = game.get("images", {}).get(what)
		var path: String = "res://assets/" + file_of(what) if own == null else "res://" + (own.file if own is Dictionary else own)
		pictures[what] = load(path) if ResourceLoader.exists(path) else null
	return pictures[what]

## Se a imagem é uma só, em vez de uma folha com várias posições.
func single(what: String) -> bool:
	return game.get("images", {}).has(what) and not game.images[what] is Dictionary

func icon(what: String, side := 28.0) -> TextureRect:
	var atlas := AtlasTexture.new()
	atlas.atlas = picture(what)
	var big := atlas.atlas.get_size()
	atlas.region = Rect2(0, 0, big.x / 3 if what.begins_with("npc") and not single(what) else minf(big.x, big.y), big.y / 3 if what.begins_with("npc") and not single(what) else minf(big.x, big.y))
	var out := TextureRect.new()
	out.texture = atlas
	out.custom_minimum_size = Vector2(side, side)
	out.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	out.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	return out


# ---------- os textos por cima ----------
func _box(color: Color, border := Color.TRANSPARENT, margin := 16) -> StyleBoxFlat:
	var s := StyleBoxFlat.new()
	s.bg_color = color
	s.set_corner_radius_all(10)
	s.set_content_margin_all(margin)
	if border.a > 0:
		s.border_color = border
		s.set_border_width_all(4)
	return s

func _build() -> void:
	var layer := CanvasLayer.new()
	add_child(layer)
	var root := Control.new()
	root.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var theme := Theme.new()
	theme.default_font_size = 22
	for state in ["normal", "hover", "pressed", "focus"]:
		theme.set_stylebox(state, "Button", _box(Color("ecdcb8"), BERRY if state != "normal" else Color("ecdcb8"), 12))
	for state in ["font_color", "font_hover_color", "font_pressed_color", "font_focus_color"]:
		theme.set_color(state, "Button", INK)
	root.theme = theme
	layer.add_child(root)
	hud.position = Vector2(16, 14)
	hud.add_theme_constant_override("separation", 4)
	toast.set_anchors_preset(Control.PRESET_CENTER_TOP)
	toast.position.y = 120
	toast.grow_horizontal = Control.GROW_DIRECTION_BOTH
	toast.add_theme_stylebox_override("normal", _box(Color("17131fd0"), Color.TRANSPARENT, 10))
	toast.modulate.a = 0
	talk.add_theme_stylebox_override("panel", _box(CREAM, INK))
	talk.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
	talk.offset_left = 60
	talk.offset_right = -60
	talk.offset_bottom = -20
	talk.grow_vertical = Control.GROW_DIRECTION_BEGIN
	talk.gui_input.connect(func(e): if (e is InputEventMouseButton or e is InputEventScreenTouch) and e.pressed and not world.asking(): act = true)
	menu.set_anchors_preset(Control.PRESET_FULL_RECT)
	touch.set_anchors_preset(Control.PRESET_FULL_RECT)
	touch.mouse_filter = Control.MOUSE_FILTER_IGNORE
	touch.draw.connect(_draw_touch)
	touch.visible = false
	talk.hide()
	for part in [hud, toast, touch, talk, menu]:
		root.add_child(part)
	var glow := GradientTexture2D.new()
	glow.gradient = Gradient.new()
	glow.gradient.set_color(0, Color.WHITE)
	glow.gradient.set_color(1, Color.TRANSPARENT)
	glow.fill = GradientTexture2D.FILL_RADIAL
	glow.fill_from = Vector2(0.5, 0.5)
	glow.fill_to = Vector2(0.5, 0)
	glow.width = 176
	glow.height = 176
	lamp.texture = glow
	lamp.energy = 1.1
	add_child(light)
	add_child(lamp)

func _clear(box: Node) -> void:
	for c in box.get_children():
		box.remove_child(c)
		c.queue_free()

func _label(text: String, size := 22, color := INK) -> Label:
	var l := Label.new()
	l.text = text
	l.add_theme_font_size_override("font_size", size)
	l.add_theme_color_override("font_color", color)
	l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	return l

func _button(text: String, done: Callable) -> Button:
	var b := Button.new()
	b.text = text
	b.pressed.connect(done)
	return b

## Mostra um menu com um título, textos e botões. O primeiro botão fica escolhido.
func _show(parts: Array) -> void:
	playing = false
	_clear(menu)
	var panel := PanelContainer.new()
	panel.add_theme_stylebox_override("panel", _box(CREAM, Color.TRANSPARENT, 28))
	var box := VBoxContainer.new()
	box.custom_minimum_size.x = 420
	box.add_theme_constant_override("separation", 14)
	panel.add_child(box)
	menu.add_child(panel)
	menu.show()
	var first: Button = null
	for p in parts:
		box.add_child(p)
		if first == null and p is Button:
			first = p
	if first:
		first.grab_focus.call_deferred()

func _word(id: String) -> String:
	return World.WORDS.get(game.get("language", "en"), World.WORDS.en)[id]

func _title() -> void:
	var saved = JSON.parse_string(FileAccess.get_file_as_string(SAVE)) if FileAccess.file_exists(SAVE) else null
	world = World.new(game, saved)
	var parts := [_label(game.name, 44, BERRY)]
	if saved != null:
		parts.append(_button(_word("go"), _begin.bind(saved)))
	parts.append(_button(_word("restart" if saved != null else "start"), _begin.bind(null)))
	_show(parts)

func _begin(saved) -> void:
	world = World.new(game, saved)
	world.happened.connect(_on)
	menu.hide()
	talk.hide()
	playing = true
	act = false
	if saved == null and game.has("intro"):
		world.say(World.list(game.intro))
	_play("music")
	_tell(world.room.get("title", ""))

func _pause() -> void:
	_save()
	var parts := [_label(_word("pause"), 34, BERRY)]
	for id in world.state.quests:
		var q: Dictionary = game.get("quests", {}).get(id, {})
		parts.append(_label(("✓ " if world.state.quests[id] == "done" else "• ") + q.get("title", id) + ("\n" + q.text if q.has("text") and world.state.quests[id] == "doing" else ""), 20))
	if world.state.quests.is_empty():
		parts.append(_label(_word("none"), 20))
	parts.append(_button(_word("go"), func(): menu.hide(); playing = true))
	parts.append(_button(_word("restart"), _begin.bind(null)))
	_show(parts)

func _ending(text: String) -> void:
	DirAccess.remove_absolute(SAVE)
	var parts := [_label(_word("win"), 44, BERRY)]
	if text != "":
		parts.append(_label(text))
	parts.append(_button(_word("again"), _begin.bind(null)))
	_show(parts)

func _save() -> void:
	if world.over:
		return
	var file := FileAccess.open(SAVE, FileAccess.WRITE)
	if file:
		file.store_string(JSON.stringify(world.save()))

func _tell(text: String) -> void:
	if text == "":
		return
	toast.text = text
	var t := create_tween()
	t.tween_property(toast, "modulate:a", 1.0, 0.15)
	t.tween_interval(1.7)
	t.tween_property(toast, "modulate:a", 0.0, 0.4)

func _draw_talk() -> void:
	_clear(talk)
	if world.talk == null:
		talk.hide()
		return
	var t: Dictionary = world.talk
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 16)
	var words := VBoxContainer.new()
	words.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	if t.who != null and t.who.has("npc"):
		row.add_child(icon("npc:" + t.who.npc, 64))
		var name := _label(game.people[t.who.npc].get("name", ""), 20, BERRY)
		name.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
		words.add_child(name)
	var text := _label(t.pages[t.page], 22)
	text.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
	words.add_child(text)
	if world.asking():
		var options := HBoxContainer.new()
		for i in t.options.size():
			var b := _button(t.options[i], func(): world.next(i); _draw_talk())
			options.add_child(b)
			if i == 0:
				b.grab_focus.call_deferred()
		words.add_child(options)
	row.add_child(words)
	talk.add_child(row)
	talk.show()
	talk.offset_top = talk.offset_bottom # cresce para cima, só o que o texto pedir

func _draw_hud() -> void:
	var s := world.state
	var now := str([s.hearts, s.most, s.coins, s.items])
	if now == shown:
		return
	shown = now
	_clear(hud)
	for i in int(s.most):
		hud.add_child(icon("heart" if i < s.hearts else "heartEmpty"))
	if s.coins > 0:
		hud.add_child(icon("coin"))
		hud.add_child(_label(str(int(s.coins)), 22, CREAM))
	for id in s.items:
		hud.add_child(icon("item:" + id if game.get("items", {}).has(id) else "key"))
		if s.items[id] > 1:
			hud.add_child(_label(str(int(s.items[id])), 22, CREAM))


# ---------- o que acontece ----------
func _play(what: String) -> void:
	if sounds.has(what):
		sounds[what].play()

func _burst(at: Vector2, color: Color, n: int) -> void:
	for i in n:
		bits.append({"at": at, "go": Vector2.from_angle(TAU * i / n + randf()) * randf_range(1.5, 4), "life": randf_range(0.35, 0.55), "color": color})

func _on(what: String, d: Dictionary) -> void:
	_play({"plate": "push", "spit": "shoot"}.get(what, what))
	match what:
		"room":
			_tell(d.title)
		"talk", "quiet":
			_draw_talk()
		"give":
			if not d.what in ["coins", "heart"] or (d.from != null and d.from.get("thing", "") == "chest"):
				_tell("%s: %s" % [_word("got"), "%d" % d.n if d.what == "coins" else d.item.get("name", d.what)])
		"quest":
			_tell("%s: %s" % [_word("done" if d.now == "done" else "new"), game.quests[d.id].title])
		"beat":
			_burst(d.at, Color.WHITE, 24 if d.get("boss", false) else 9)
		"hit":
			_burst(d.at, Color("ffe48a"), 4)
		"win":
			_ending.call_deferred(d.text)
	if what in ["door", "chest", "unlock", "gate", "quest"]:
		_save.call_deferred()


# ---------- comandos ----------
func _input(event: InputEvent) -> void:
	if event is InputEventScreenTouch or event is InputEventScreenDrag:
		_finger(event)
	if not playing or event.is_echo() or not event.is_pressed():
		return
	var free: bool = not world.asking()
	if event is InputEventKey:
		if event.keycode in [KEY_ESCAPE, KEY_P]:
			_pause.call_deferred()
		elif event.keycode in [KEY_SPACE, KEY_ENTER, KEY_E, KEY_Z] and free:
			act = true
			get_viewport().set_input_as_handled()
		elif event.keycode in [KEY_X, KEY_K]:
			shoot = true
	elif event is InputEventJoypadButton:
		if event.button_index == JOY_BUTTON_START:
			_pause.call_deferred()
		elif event.button_index == JOY_BUTTON_A and free:
			act = true
		elif event.button_index in [JOY_BUTTON_X, JOY_BUTTON_B]:
			shoot = true

func _pad() -> Vector2:
	var out := Vector2.ZERO
	for dir in KEYS:
		if KEYS[dir].any(func(k): return Input.is_physical_key_pressed(k)):
			out += World.DIRS[dir]
	var joy := Vector2(Input.get_joy_axis(0, JOY_AXIS_LEFT_X), Input.get_joy_axis(0, JOY_AXIS_LEFT_Y))
	out += joy if joy.length() > 0.3 else Vector2.ZERO
	out.x += float(Input.is_joy_button_pressed(0, JOY_BUTTON_DPAD_RIGHT)) - float(Input.is_joy_button_pressed(0, JOY_BUTTON_DPAD_LEFT))
	out.y += float(Input.is_joy_button_pressed(0, JOY_BUTTON_DPAD_DOWN)) - float(Input.is_joy_button_pressed(0, JOY_BUTTON_DPAD_UP))
	return (out + stick).limit_length(1)

func _finger(event: InputEvent) -> void:
	fingers = true
	touch.visible = playing
	var view := get_viewport_rect().size
	var center := Vector2(100, view.y - 100)
	if event is InputEventScreenTouch:
		if event.pressed and event.position.distance_to(center) < 90:
			stick_finger = event.index
		elif not event.pressed and event.index == stick_finger:
			stick_finger = -1
			stick = Vector2.ZERO
		elif event.pressed and playing and world.talk == null:
			if event.position.distance_to(view - Vector2(80, 90)) < 60:
				act = true
			elif event.position.distance_to(view - Vector2(180, 130)) < 45:
				shoot = true
			elif event.position.distance_to(Vector2(view.x - 36, 36)) < 36:
				_pause.call_deferred()
	if event.index == stick_finger:
		stick = ((event.position - center) / 60).limit_length(1)
	touch.queue_redraw()

func _draw_touch() -> void:
	var view := get_viewport_rect().size
	touch.draw_circle(Vector2(100, view.y - 100), 66, Color(CREAM, 0.2))
	touch.draw_circle(Vector2(100, view.y - 100) + stick * 34, 32, Color(CREAM, 0.6))
	touch.draw_circle(view - Vector2(80, 90), 42, Color(BERRY, 0.85))
	if world and world.state.has.get("bow", false):
		touch.draw_circle(view - Vector2(180, 130), 32, Color("3b74cfd0"))
	for x in [30, 42]:
		touch.draw_rect(Rect2(view.x - x - 6, 26, 6, 20), CREAM)


# ---------- desenhar ----------
func _process(dt: float) -> void:
	if world == null:
		return
	touch.visible = fingers and playing
	if playing:
		var talking := world.talk != null
		world.step(minf(dt, 0.05), _pad(), act, shoot)
		if talking and act:
			_draw_talk()
	act = false
	shoot = false
	for b in bits:
		b.at += b.go * dt
		b.life -= dt
	bits = bits.filter(func(b): return b.life > 0)
	_draw_hud()
	var view := get_viewport_rect().size
	var zoom := maxf(1, floorf(minf(view.x / (10.5 * N), view.y / (8.5 * N))))
	var seen := view / zoom
	var whole := Vector2(world.size) * N
	var at: Vector2 = world.hero.at * N + Vector2.ONE * N / 2
	var corner := Vector2.ZERO
	for i in 2:
		corner[i] = (whole[i] - seen[i]) / 2 if whole[i] <= seen[i] else clampf(at[i] - seen[i] / 2, 0, whole[i] - seen[i])
	scale = Vector2.ONE * zoom
	position = -(corner * zoom).round() + Vector2(sin(world.time * 90) * world.shake * 8 * zoom, 0)
	var dark: bool = world.room.get("dark", false)
	light.color = Color("241f3d") if dark else Color.WHITE
	lamp.enabled = dark
	lamp.position = at
	queue_redraw()

func _kind(x: int, y: int) -> String:
	var c := World.letter_at(world.room.map, x, y)
	if c == "":
		return "out"
	return "water" if world.meaning(c).get("look", "") == "boat" else world.meaning(c).get("kind", "")

func _is_door(x: int, y: int) -> bool:
	var c := World.letter_at(world.room.map, x, y)
	return c != "" and world.meaning(c).get("thing", "") == "door"

## Que quadrado se desenha em cada sítio, conforme o que está à volta.
func _look(x: int, y: int) -> String:
	var c := World.letter_at(world.room.map, x, y)
	if c == "":
		return "wallTop"
	var m := world.meaning(c)
	var h := (x * 7 + y * 13 + x * y) % 11
	match m.get("kind", ""):
		"wall": return "wallTop" if _kind(x, y + 1) in ["wall", "out"] else "wallFront"
		"house":
			if _kind(x, y + 1) != "house" and not _is_door(x, y + 1):
				return "houseWindow" if (x + y) % 2 else "houseWall"
			return "roofEdge" if (_kind(x, y + 2) != "house" and not _is_door(x, y + 2)) or _is_door(x, y + 1) else "roof"
		"tree", "rock", "path", "bridge", "spikes": return m.kind
		"water": return "water%d" % (int(world.time * 1.4) % 2) if _kind(x, y - 1) in ["water", "bridge", "out"] else "shore"
		"plants": return "plants%d" % (h % 2)
	if m.get("thing", "") == "door":
		var hard := ["wall", "house"]
		if _kind(x, y - 1) in hard or "house" in [_kind(x - 1, y), _kind(x + 1, y)] or (y == 0 and _kind(x - 1, y) in hard):
			return "door"
		return "path" if x == 0 or y == 0 or x == world.size.x - 1 or y == world.size.y - 1 or _kind(x - 1, y) in hard or _kind(x + 1, y) in hard else "stairs"
	var by := [_kind(x + 1, y), _kind(x - 1, y), _kind(x, y + 1), _kind(x, y - 1)]
	if by.count("path") > 1:
		return "path"
	if m.get("look", "") == "boat" and by.count("water") > 0:
		return "water0"
	if by.count("bridge") > 1 or by.count("bridge") > 0 and by.count("water") > 1:
		return "bridge"
	return "ground%d" % (0 if h < 6 else 1 if h < 8 else 2 if h < 10 else 3)

func _square(sheet: Texture2D, id: String, at: Vector2) -> void:
	var i := ORDER.find(id)
	draw_texture_rect_region(sheet, Rect2(at, Vector2(N, N)), Rect2((i % 8) * N, (i / 8) * N, N, N))

func _person(what: String, dir: String, frame: int, at: Vector2) -> void:
	var img := picture(what)
	if img == null:
		return
	var big := img.get_size()
	var part := Rect2(Vector2.ZERO, big)
	var w := N * 1.15
	if not single(what):
		part = Rect2(frame * big.x / 3, {"down": 0, "up": 1}.get(dir, 2) * big.y / 3, big.x / 3, big.y / 3)
		w = N
	var h := w * part.size.y / part.size.x
	draw_texture_rect_region(img, Rect2(at + Vector2(-w / 2, N / 2 - h - 1), Vector2(-w if dir == "left" else w, h)), part)

func _draw() -> void:
	if world == null:
		return
	var sheet := picture("tiles:" + world.room.get("theme", "field"))
	for y in world.size.y:
		for x in world.size.x:
			_square(sheet, _look(x, y), Vector2(x, y) * N)
			var own := "tile:" + World.letter_at(world.room.map, x, y)
			if game.get("images", {}).has(own):
				draw_texture_rect(picture(own), Rect2(Vector2(x, y) * N, Vector2(N, N)), false)
	var all: Array = world.things.filter(func(t): return t.thing != "door")
	all.append(world.hero)
	all.sort_custom(func(a, b): return _depth(a) < _depth(b))
	for t in all:
		_thing(t, sheet)
	for p in world.shots:
		draw_set_transform(p.at * N + Vector2.ONE * N / 2, 0.0 if p.foe != null else p.go.angle())
		draw_texture_rect(picture("spit" if p.foe != null else "arrow"), Rect2(-N / 2, -N / 2, N, N), false)
	draw_set_transform(Vector2.ZERO)
	for b in bits:
		draw_rect(Rect2(b.at * N + Vector2.ONE * (N / 2 - 1), Vector2(2, 2)), b.color)

func _depth(t: Dictionary) -> float:
	return -99.0 if t.get("thing", "") == "plate" or (t.get("thing", "") == "gate" and t.opened) else t.at.y + (0.01 if is_same(t, world.hero) else 0.0)

func _thing(t: Dictionary, sheet: Texture2D) -> void:
	var at: Vector2 = t.at * N
	var middle := at + Vector2(N, N) / 2
	if is_same(t, world.hero):
		if t.hurt > 0 and fmod(world.time * 16, 2) < 1:
			return
		var swing := func():
			if t.swing > 0:
				draw_set_transform(middle + World.DIRS[t.dir] * 9, World.DIRS[t.dir].angle())
				draw_texture_rect(picture("swing"), Rect2(-10, -10, 20, 20), false, Color(1, 1, 1, minf(1, t.swing * 9)))
				draw_set_transform(Vector2.ZERO)
		if t.dir == "up":
			swing.call()
		_person("hero", t.dir, 1 + int(world.time * 7) % 2 if t.moving else 0, middle)
		if t.dir != "up":
			swing.call()
		return
	var tile: String = {"lock": "lock", "gate": "gateOpen" if t.get("opened", false) else "gate", "plate": "plateDown" if t.get("down", false) else "plate", "block": "block", "chest": "chestOpen" if t.get("opened", false) else "chest", "sign": "sign", "end": "end"}.get(t.thing, "")
	if t.thing == "sign" and t.get("look", "") != "" and picture("scene:" + t.look) != null: # uma coisa grande: assenta no fundo do quadrado e cresce para cima
		var tall := picture("scene:" + t.look)
		draw_texture(tall, Vector2(roundf(at.x + N / 2.0 - tall.get_width() / 2.0), at.y + N - tall.get_height()))
	elif tile != "":
		_square(sheet, tile, at)
	elif t.thing == "npc":
		_person("npc:" + t.npc, t.get("face", "down"), 0, middle)
	elif t.thing == "enemy":
		var img := picture("enemy:" + t.kind)
		var big := img.get_size() / Vector2(1 if single("enemy:" + t.kind) else 2, 1)
		var side: float = N * t.size
		var up := 3 + sin(world.time * 5) if t.flies else 0.0
		draw_texture_rect_region(img, Rect2(middle + Vector2(-side / 2, side / 2 - side * big.y / big.x - up), Vector2(-side if t.left else side, side * big.y / big.x)), Rect2(0 if single("enemy:" + t.kind) else big.x * (int(world.time * 4) % 2), 0, big.x, big.y), Color(2.2, 2.2, 2.2) if t.hurt > 0 else Color.WHITE)
		if t.get("boss", false):
			draw_rect(Rect2(middle + Vector2(-17, -side / 2 - 9), Vector2(34, 5)), Color("17131f"))
			draw_rect(Rect2(middle + Vector2(-16, -side / 2 - 8), Vector2(32 * maxf(0, t.life / t.full), 3)), Color("e2404f"))
	elif t.thing == "coin":
		draw_texture_rect_region(picture("coin"), Rect2(at, Vector2(N, N)), Rect2(0.0 if fmod(world.time * 3 + t.at.x, 2) < 1.4 else N, 0, N, N))
	else:
		var what: String = t.thing if t.thing != "item" else World.amount(t.item)[1]
		if what == "coins":
			what = "coin"
		var img := picture("item:" + what if game.get("items", {}).has(what) else what)
		draw_texture_rect(img, Rect2(at + Vector2(0, roundf(sin(world.time * 3 + at.x) * 1.2)), Vector2(N, N)), false)


# ---------- confirmar ----------
## godot --headless --path . -- --check abre todas as salas e anda um bocadinho em cada uma.
func _check() -> void:
	world = World.new(game)
	var wrong: Array = []
	for n in ["hero", "heart", "coin", "key"]:
		if picture(n) == null:
			wrong.append("assets/" + file_of(n))
	for id in game.get("people", {}):
		if picture("npc:" + id) == null:
			wrong.append("assets/" + file_of("npc:" + id))
	for id in game.rooms:
		world.enter(id, 1, 1, "down")
		if picture("tiles:" + world.room.get("theme", "field")) == null:
			wrong.append("tiles:" + id)
		for i in 120:
			world.step(1 / 30.0, [Vector2.RIGHT, Vector2.DOWN, Vector2.LEFT, Vector2.UP][i / 30], i % 9 == 0)
	print("OK: %d rooms" % game.rooms.size() if wrong.is_empty() else "Missing: " + ", ".join(PackedStringArray(wrong)))
	get_tree().quit(0 if wrong.is_empty() else 1)
