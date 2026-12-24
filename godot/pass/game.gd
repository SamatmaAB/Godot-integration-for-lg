extends Node3D

const Art := preload("res://crossing/visuals.gd")
const Terrain := preload("res://pass/terrain.gd")
const Actor := preload("res://pass/actor.gd")
const Batch := preload("res://crossing/mesh_batch.gd")
const KEYS := {KEY_J:"light", KEY_K:"heavy", KEY_SPACE:"dodge", KEY_SHIFT:"block",
	KEY_L:"sprint", KEY_ENTER:"confirm", KEY_ESCAPE:"pause", KEY_R:"restart",
	KEY_1:"fury", KEY_2:"grace", KEY_E:"heal", KEY_F:"view", KEY_Q:"reverse",
	KEY_Z:"turn_left", KEY_X:"turn_right"}

var hero: Actor
var actors: Array[Actor] = []
var world: Node3D
var terrain: Terrain
var hitstop := 0.0
var shake := 0.0
var talent := ""
var flasks := 1
var buffered := {}
var background := false
var first_person := false
var pending_view := false
var heading := 0.0
var hands := preload("res://pass/art/first_person.gd").new()
var phase := "menu"
var saved := false
var stage := 0
var score := 0
var elapsed := 0.0
var presses := []
var effects := []
var sparks: Batch
var sounds := {}
var sound_on := DisplayServer.get_name() != "headless"
var input_axis := Vector2.ZERO
var held := []
var lg := preload("res://addons/liquid_galaxy/lg_manager.gd").new()
var ai_usec := 0


func _ready() -> void:
	add_child(lg)
	$Camera.add_child(hands)
	background = lg.role == "master" and lg.bridge.background
	if background:
		get_viewport().disable_3d = true
		$HUD.hide()
	lg.scenes.assign(["lookout", "courtyard", "bridge", "ending"])
	lg.register_camera($Camera, self)
	for kind in Actor.STATS:
		lg.register_prefab(kind, _knight.bind(kind), Actor.Knight.FIELDS,
			["blend","motion","flash"], "Animation")
	lg.register_prefab("crate", _crate)
	sparks = Batch.new(self, BoxMesh.new(), Art.paint("#ffdb9f", true),
		AABB(Vector3(-40, -4, -12), Vector3(80, 12, 24)))
	sounds = preload("res://crossing/arena.gd").sound_bank()
	sounds.cross = sounds.light
	sounds.finish = sounds.heavy
	if lg.role == "display":
		$HUD.visible = lg.rig.screenId == ceilf(lg.rig.screens / 2.0)
		set_physics_process(false)
		set_process_input(false)
		lg.presented.connect(_present)
		lg.transition.connect(func(_id): effects.clear())
		lg.event_received.connect(func(kind, p): _effect(kind, Vector3(p.x, p.y, p.z), p.time))
		return
	$HUD.confirm.connect(func(): presses.append("confirm"))
	_reset(false)
	lg.begin_scene("lookout")


func _knight(kind: String) -> Node3D:
	var model := Actor.Knight.new()
	model.build(kind)
	return model


func _crate() -> Node3D:
	var model := Node3D.new()
	$Fortress.crate(model)
	return model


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
	talent = talent if saved else ""
	flasks = 1
	hitstop = 0
	shake = 0
	buffered.clear()
	score = 200 if saved else 0
	stage = 1 if saved else 0
	elapsed = 0
	heading = 0
	pending_view = false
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
		$Fortress.crate(crate)
		world.add_child(crate)
		lg.register_entity("crate_" + str(x), "crate", crate)
	_camera(true)
	_present(_info())


func _spawn(kind: String, x: float, z: float) -> Actor:
	var actor := Actor.new()
	world.add_child(actor)
	actor.setup(kind, Vector3(x, .02, z),background)
	lg.register_entity(kind, kind, actor.model, actor, actor.model.player)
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
	if lg.role == "master":
		var remote := lg.controls()
		if remote.pause:
			_pause()
			presses.clear()
		if remote.frozen:
			return
		input_axis = Vector2(remote.axis[0], remote.axis[1])
		held = remote.held
		presses.append_array(remote.press)
	var keys := presses.duplicate()
	if "view" in keys and phase == "play":
		pending_view = not pending_view
	for key in presses:
		if key in ["light","heavy","dodge"] and phase == "play" and (hero.state.remaining > 0 or hitstop > 0):
			buffered[key] = elapsed + .18
	presses.clear()
	for code in KEYS:
		if KEYS[code] in ["block", "sprint", "light", "heavy","turn_left","turn_right"] and Input.is_key_pressed(code):
			keys.append(KEYS[code])
	keys.append_array(held)
	var axis := Vector2(_axis(KEY_D, KEY_RIGHT, KEY_A, KEY_LEFT), _axis(KEY_S, KEY_DOWN, KEY_W, KEY_UP))
	if axis.is_zero_approx():
		axis = input_axis
	if "restart" in keys or ("confirm" in keys and phase in ["defeat", "victory"]):
		_reset(phase == "defeat" and "restart" not in keys)
		lg.begin_scene("bridge" if saved else "courtyard")
		phase = "play"
	elif ("confirm" in keys or "pause" in keys) and phase in ["menu", "paused"]:
		if phase == "menu":
			lg.begin_scene("courtyard")
		phase = "play"
		for child in world.get_children():
			if child is RigidBody3D:
				child.freeze = false
	elif "pause" in keys and phase == "play":
		_pause()
	if phase == "menu":
		hero.model.motion += dt*.6
		hero.model.seek_motion("idle",hero.model.motion)
	if phase == "play" and hitstop > 0:
		hitstop = maxf(0,hitstop-dt)
		if hitstop == 0:
			_freeze(false)
	elif phase == "play":
		elapsed += dt
		var switched := pending_view
		pending_view = false
		if switched:
			first_person = not first_person
			heading = 0
		hero.view_axis = Vector3.ZERO
		if first_person:
			if "reverse" in keys:
				heading += PI
			heading += (float("turn_right" in keys)-float("turn_left" in keys))*dt*2.45
			hero.view_axis = Vector3(cos(heading),0,sin(heading))
			axis = Vector2(-axis.y,axis.x).rotated(heading)
		if hero.state.remaining <= dt:
			for key in buffered:
				if buffered[key] >= elapsed:
					keys.append(key)
			buffered.clear()
		if stage > 0 and talent.is_empty():
			if "fury" in keys:
				talent = "fury"
			elif "grace" in keys:
				talent = "grace"
		hero.talent = talent
		if "heal" in keys and flasks > 0 and hero.hp > 0 and hero.hp < 100:
			hero.hp = mini(100,hero.hp + 45)
			flasks -= 1
			_cue("shrine",hero.position)
		var start := Time.get_ticks_usec()
		for actor in actors.duplicate():
			actor.step(dt, hero, axis, keys)
			if actor != hero and actor.hp <= 0 and actor.state.age > .64:
				score += 300 if actor.kind == "captain" else 100
				actors.erase(actor)
				actor.queue_free()
		ai_usec = Time.get_ticks_usec() - start
		_progress()
		_camera(switched)
		if hitstop > 0:
			_freeze(true)
	var info := _info()
	lg.publish(info)
	_present(info)


func _progress() -> void:
	if hero.hp <= 0:
		if hero.state.age > .53:
			phase = "defeat"
			lg.begin_scene("ending")
			_pause()
		return
	if stage == 0 and actors.size() == 1:
		stage = 1
		terrain.gates[0].collision_layer = 0
	if stage == 1 and not saved and hero.position.x >= .25:
		saved = true
		hero.hp = 100
		hero.stamina = 100
		flasks = 1
		_cue("shrine", hero.position)
	if stage == 1 and hero.position.x >= 10:
		lg.begin_scene("bridge")
		stage = 2
		_spawn("captain", 23, 0)
	if stage == 2 and actors.size() == 1:
		stage = 3
		terrain.gates[1].collision_layer = 0
	if stage == 3 and hero.position.x > 32:
		phase = "victory"
		lg.begin_scene("ending")
		_pause()


func _camera(snap: bool) -> void:
	if first_person and phase != "menu":
		var forward := Vector3(cos(heading),0,sin(heading))
		var bob := .025*sin(hero.model.motion*14)*hero.model.blend
		$Camera.position = hero.position + Vector3.UP*(1.54+bob) - forward*.12
		$Camera.look_at($Camera.position+forward+Vector3.DOWN*(.138+shake*.36))
		shake = move_toward(shake,0,.009)
		return
	var target := Vector3(hero.position.x + .58, 1.24, hero.position.z * .71)
	var offset := Vector3(0, 2.46, 5.12)
	if phase == "menu":
		offset = Vector3(1.24,.53,2.65)
		target = hero.position + Vector3(0,1.21,0)
	$Camera.position = target + offset if snap else $Camera.position.lerp(target + offset, .14)
	shake = move_toward(shake,0,.009)
	$Camera.look_at($Camera.position-offset + Vector3(sin(elapsed*81),cos(elapsed*64),0)*shake)


func _freeze(value: bool) -> void:
	for body in world.get_children():
		if body is RigidBody3D:
			body.freeze = value


func _info() -> Dictionary:
	var boss = actors.back() if stage == 2 else null
	var danger := 0.
	if first_person:
		for enemy in actors:
			if enemy != hero and enemy.damage > 0 and enemy.state.name in ["sweep","lunge","cyclone"]:
				danger = maxf(danger,enemy.state.age / maxf(.01,enemy.impact))
	return {"phase":phase, "score":score, "saved":saved, "hp":hero.hp, "energy":hero.stamina,
		"pov":first_person and phase != "menu","danger":danger,
		"talent":talent,"flasks":flasks,"combo":hero.combo if hero.chain_time > 0 else 0,
		"riposte":hero.riposte>0,"boss":boss.hp if boss else 0,"rage":boss.model.enraged if boss else false,
		"stage":stage, "time":elapsed, "goal":["Defeat both guards", "Cross the bridge",
		"Defeat the captain", "Exit through the gate"][stage]}


func _cue(kind: String, point: Vector3) -> void:
	if kind in ["hit","parry","fall","break"]:
		hitstop = .083 if kind == "parry" else .05
		shake = .073 if kind == "fall" else .042
	lg.send_event(kind, {"x":point.x, "y":point.y, "z":point.z, "time":elapsed})
	_effect(kind, point, elapsed)


func _effect(kind: String, point: Vector3, time: float) -> void:
	if background:
		return
	if lg.bridge.sound if lg.bridge else sound_on:
		if kind in ["hit","parry","fall","break"]:
			$Steel.pitch_scale = 1.24 if kind == "parry" else (.73 if kind == "fall" else 1.)
			$Steel.play(.12)
		elif sounds.has(kind):
			$Sound.stream = sounds[kind]
			$Sound.play()
	if kind in ["hit", "fall", "parry", "shrine", "break"]:
		effects.append([point, time])


func _present(info: Dictionary) -> void:
	var avatar = lg.replicas.get("player") if lg.role == "display" else hero.model
	lg.set_clip_near(.065 if info.pov else 1.)
	if lg.debug:
		var model: Node3D = avatar
		if model:
			var point: Vector2 = $Camera.unproject_position(model.global_position + Vector3.UP)
			lg.report({"phase":info.phase, "score":info.score, "x":model.global_position.x,
				"screenX":point.x / get_viewport().get_visible_rect().size.x, "actorsUs":ai_usec,
				"clip":model.action, "cursor":model.cursor, "z":model.global_position.z,
				"stage":info.stage,"hp":info.hp,"boss":info.boss,"talent":info.talent,"rage":info.rage,
				"pov":info.pov})
	if background:
		return
	if avatar:
		avatar.visible = not info.pov
		hands.visible = info.pov
		if info.pov:
			hands.present(avatar)
	$HUD.info = info
	$HUD.queue_redraw()
	var time: float = info.time
	$Fortress.present(info,lg.bridge.quality if lg.bridge else "balanced")
	var audible: bool = lg.bridge.sound if lg.bridge else sound_on
	for audio in [$Wind,$Score]:
		if audible != audio.playing:
			if audible:
				audio.play(fmod(time,audio.stream.get_length()))
			else:
				audio.stop()
	if not audible:
		$Steel.stop()
		$Sound.stop()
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
