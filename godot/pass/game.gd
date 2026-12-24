extends Node3D

const Art := preload("res://crossing/visuals.gd")
const Terrain := preload("res://pass/terrain.gd")
const Actor := preload("res://pass/actor.gd")
const Batch := preload("res://crossing/mesh_batch.gd")
const KEYS := {KEY_J:"light", KEY_K:"heavy", KEY_SPACE:"dodge", KEY_SHIFT:"block",
	KEY_L:"sprint", KEY_ENTER:"confirm", KEY_ESCAPE:"pause", KEY_R:"restart"}

var hero: Actor
var actors: Array[Actor] = []
var world: Node3D
var terrain: Terrain
var map: Dictionary
var phase := "menu"
var saved := false
var stage := 0
var score := 0
var elapsed := 0.0
var presses := []
var effects := []
var sparks: Batch
var sounds := {}
var sound_on := true
var input_axis := Vector2.ZERO
var held := []


func _ready() -> void:
	map = Art.new().build($Fortress)
	Terrain.scenery($Fortress)
	sparks = Batch.new(self, BoxMesh.new(), Art.paint("#ffdb9f", true),
		AABB(Vector3(-40, -4, -12), Vector3(80, 12, 24)))
	sounds = preload("res://crossing/arena.gd").sound_bank()
	$HUD.confirm.connect(func(): presses.append("confirm"))
	_reset(false)


func _reset(retry: bool) -> void:
	if world:
		world.free()
	world = Node3D.new()
	add_child(world)
	terrain = Terrain.new()
	world.add_child(terrain)
	actors.clear()
	effects.clear()
	saved = saved and retry
	score = 200 if saved else 0
	stage = 1 if saved else 0
	elapsed = 0
	hero = _spawn("player", 1 if saved else -29, 0)
	if not saved:
		_spawn("scout", -13, 0)
		_spawn("shield", -7, 1)
	else:
		terrain.gates[0].collision_layer = 0
	for x in [-25, -11, 8, 17]:
		var crate := RigidBody3D.new()
		crate.position = Vector3(x, .51, .3 if x == -25 else -1)
		crate.collision_layer = 8
		crate.collision_mask = 1 | 2 | 8
		crate.linear_damp = 1.5
		Terrain.shape(crate, Vector3.ONE, Vector3.ZERO)
		Terrain.crate_model(crate)
		world.add_child(crate)
	_camera(true)
	_present(_info())


func _spawn(kind: String, x: float, z: float) -> Actor:
	var actor := Actor.new()
	world.add_child(actor)
	actor.setup(kind, Vector3(x, .02, z))
	actor.cue.connect(_cue)
	actors.append(actor)
	return actor


func _input(event: InputEvent) -> void:
	if event is InputEventKey and event.pressed and not event.echo and KEYS.has(event.keycode):
		presses.append(KEYS[event.keycode])


func _axis(positive: Key, alternate: Key, negative: Key, other: Key) -> float:
	return float(Input.is_key_pressed(positive) or Input.is_key_pressed(alternate)) - \
		float(Input.is_key_pressed(negative) or Input.is_key_pressed(other))


func _pause() -> void:
	if phase == "play":
		phase = "paused"
	for child in world.get_children():
		if child is RigidBody3D:
			child.freeze = phase != "play"


func _physics_process(dt: float) -> void:
	var keys := presses.duplicate()
	presses.clear()
	for code in KEYS:
		if KEYS[code] in ["block", "sprint", "light", "heavy"] and Input.is_key_pressed(code):
			keys.append(KEYS[code])
	keys.append_array(held)
	var axis := Vector2(_axis(KEY_D, KEY_RIGHT, KEY_A, KEY_LEFT), _axis(KEY_S, KEY_DOWN, KEY_W, KEY_UP))
	if axis.is_zero_approx():
		axis = input_axis
	if "restart" in keys or ("confirm" in keys and phase in ["defeat", "victory"]):
		_reset(phase == "defeat" and "restart" not in keys)
		phase = "play"
	elif ("confirm" in keys or "pause" in keys) and phase in ["menu", "paused"]:
		phase = "play"
		for child in world.get_children():
			if child is RigidBody3D:
				child.freeze = false
	elif "pause" in keys and phase == "play":
		_pause()
	if phase == "play":
		elapsed += dt
		for actor in actors.duplicate():
			actor.step(dt, hero, axis, keys)
			if actor != hero and actor.hp <= 0 and actor.state.age > .64:
				score += 300 if actor.kind == "captain" else 100
				actors.erase(actor)
				actor.queue_free()
		_progress()
		_camera(false)
	_present(_info())


func _progress() -> void:
	if hero.hp <= 0:
		if hero.state.age > .53:
			phase = "defeat"
			_pause()
		return
	if stage == 0 and actors.size() == 1:
		stage = 1
		terrain.gates[0].collision_layer = 0
	if stage == 1 and not saved and hero.position.x >= .25:
		saved = true
		hero.hp = 100
		hero.stamina = 100
		_cue("shrine", hero.position)
	if stage == 1 and hero.position.x >= 10:
		stage = 2
		_spawn("captain", 23, 0)
	if stage == 2 and actors.size() == 1:
		stage = 3
		terrain.gates[1].collision_layer = 0
	if stage == 3 and hero.position.x > 32:
		phase = "victory"
		_pause()


func _camera(snap: bool) -> void:
	var target := Vector3(hero.position.x + 1.1, 1.23, hero.position.z * .55)
	var offset := Vector3(0, 4.35, 7.75)
	$Camera.position = target + offset if snap else $Camera.position.lerp(target + offset, .14)
	$Camera.look_at($Camera.position - offset)


func _info() -> Dictionary:
	return {"phase":phase, "score":score, "saved":saved, "hp":hero.hp, "energy":hero.stamina,
		"stage":stage, "time":elapsed, "goal":["Defeat both guards", "Cross the bridge",
		"Defeat the captain", "Exit through the gate"][stage]}


func _cue(kind: String, point: Vector3) -> void:
	_effect(kind, point, elapsed)


func _effect(kind: String, point: Vector3, time: float) -> void:
	if sound_on and sounds.has(kind):
		$Sound.stream = sounds[kind]
		$Sound.play()
	if kind in ["hit", "fall", "parry", "shrine", "break"]:
		effects.append([point, time])


func _present(info: Dictionary) -> void:
	$HUD.info = info
	$HUD.queue_redraw()
	var time: float = info.time
	map.gates[0].position.y = 3.6 if info.stage >= 1 else 0.0
	map.gates[1].position.y = 3.6 if info.stage == 3 else 0.0
	for flag in map.banners:
		flag.rotation.x = -.07 + .19 * sin(time * 3 + flag.position.x)
	for flame in map.lamps:
		flame.scale.y = .45 + .1 * sin(time * 17 + flame.position.x)
	sparks.begin(effects.size() * 14)
	while effects and time - effects.front()[1] > .45:
		effects.pop_front()
	for effect in effects:
		var t := clampf((time - effect[1]) / .45, 0, 1)
		for i in 14:
			var v := Vector3(cos(i * 2.4), 1.2 + sin(i) * .7, sin(i * 2.4))
			var point: Vector3 = effect[0] + Vector3.UP * (.93 - t * t * 2) + v * t * 1.6
			sparks.append(Transform3D(Basis.from_scale(Vector3(.15, .07, .07) * (1 - t)), point))
	sparks.finish()
