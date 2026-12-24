extends CharacterBody3D

const Terrain := preload("res://pass/terrain.gd")
const State := preload("res://pass/state.gd")
const Knight := preload("res://pass/knight.gd")
const STATS := {
	# health, speed, reach, windup, damage
	"player": [100, 5.4, 2.5, .13, 24],
	"scout": [42, 3.6, 1.9, .49, 11],
	"shield": [74, 2.35, 2.1, .66, 16],
	"captain": [168, 3.15, 2.85, .84, 24]
}

signal cue(kind: String, point: Vector3)
var state := State.new()
var kind: String
var hp: int
var stamina := 100.0
var model := Knight.new()
var home: Vector3
var cooldown := 0.0
var hit := Area3D.new()
var sight: Area3D
var ray := RayCast3D.new()
var agent: NavigationAgent3D
var alerted := false
var patrol_side := 1
var impact := 0.0
var damage := 0
var direction := Vector3.RIGHT
var travel := Vector3.ZERO
var repath := 0.0
var talent := ""
var combo := 0
var chain_time := 0.0
var riposte := 0.0
var attacks := 0
var knockback := Vector3.ZERO
var parry_lock := 0.0
var view_axis := Vector3.ZERO


func setup(species: String, start: Vector3, background := false) -> void:
	kind = species
	hp = STATS[kind][0]
	position = start
	home = start
	collision_layer = 2
	collision_mask = 1 | 2 | 8
	var capsule := CapsuleShape3D.new()
	capsule.radius = .59 if kind == "captain" else .47
	capsule.height = 1.8
	var collider := CollisionShape3D.new()
	collider.shape = capsule
	collider.position.y = .91
	add_child(collider)
	var hurt := Area3D.new()
	hurt.collision_layer = 4
	hurt.collision_mask = 0
	add_child(hurt)
	Terrain.shape(hurt, Vector3(.76, 1.7, .76), Vector3.UP * .88)
	hit.collision_layer = 0
	hit.collision_mask = 4 | 8
	add_child(hit)
	Terrain.shape(hit, Vector3(2.4, 1.6, 2.95), Vector3(0, .85, 1.43))
	ray.collision_mask = 1
	ray.position.y = .95
	add_child(ray)
	if kind != "player":
		sight = Area3D.new()
		agent = NavigationAgent3D.new()
		direction = Vector3.LEFT
		sight.collision_layer = 0
		sight.collision_mask = 2
		add_child(sight)
		Terrain.shape(sight, Vector3(21, 4, 15), Vector3.UP)
		agent.path_desired_distance = .38
		agent.target_desired_distance = .35
		add_child(agent)
	rotation.y = atan2(direction.x, direction.z)
	add_child(model)
	if not background:
		model.build(kind)
	_present(0)


func _present(dt: float) -> void:
	model.health = hp
	model.maximum = STATS[kind][0]
	model.blend = move_toward(model.blend, clampf(velocity.length() / 4, 0, 1), dt * 7)
	model.motion += dt * (1.0 + model.blend * .55)
	model.duration = state.length
	model.flash = move_toward(model.flash,0,dt*6)
	model.animate(state.name, state.age, impact)


func step(dt: float, hero, axis: Vector2, keys: Array) -> void:
	cooldown = maxf(0, cooldown - dt)
	chain_time = maxf(0,chain_time-dt)
	riposte = maxf(0,riposte-dt)
	parry_lock = maxf(0,parry_lock-dt)
	travel = Vector3.ZERO
	var locked := state.advance(dt)
	if hp <= 0:
		_present(dt)
		return
	if kind == "captain" and hp <= 84 and not model.enraged:
		model.enraged = true
		state.enter("rage",.86)
		cue.emit("warning",position)
		damage = 0
		cooldown = 0
		attacks = 0
		locked = true
	if locked:
		if damage > 0 and state.age >= impact:
			_strike()
			damage = 0
		if state.name == "dodge":
			travel = direction * 12
		elif state.name == "lunge" and state.age < impact:
			travel = direction * 2.3
		elif state.name in ["light","cross","finish","heavy"] and state.age < impact:
			travel = direction * 1.65
	elif kind == "player":
		_control(dt, axis.limit_length(), keys)
	else:
		_think(dt, hero)
	var acceleration := 65.0 if locked else 32.0
	velocity = velocity.move_toward(travel, dt * acceleration)
	if knockback.length() > .05:
		velocity = knockback
		knockback = knockback.move_toward(Vector3.ZERO,dt*24)
	velocity.y = -2
	move_and_slide()
	velocity.y = 0
	for i in get_slide_collision_count():
		var body := get_slide_collision(i).get_collider()
		if body is RigidBody3D:
			body.apply_central_impulse(-get_slide_collision(i).get_normal() * .42)
	rotation.y = rotate_toward(rotation.y, atan2(direction.x, direction.z), dt * 23)
	_present(dt)


func _control(dt: float, axis: Vector2, keys: Array) -> void:
	if axis.length() > .08:
		direction = Vector3(axis.x, 0, axis.y).normalized()
	if not view_axis.is_zero_approx() and ("dodge" not in keys or axis.is_zero_approx()):
		direction = view_axis
	var dodge_cost := 10 if talent == "grace" else 18
	if "dodge" in keys and stamina >= dodge_cost:
		state.enter("dodge", .31)
		stamina -= dodge_cost
		cue.emit("dodge", position)
	elif "block" in keys and stamina > 1:
		state.enter("block")
		stamina -= 3 * dt
		travel = Vector3(axis.x, 0, axis.y) * 1.65
	elif "heavy" in keys and stamina >= 23:
		stamina -= 23
		combo = 0
		_attack("heavy", .31, 47, .61)
	elif "light" in keys and stamina >= 10:
		stamina -= 10
		combo = combo%3+1 if chain_time > 0 else 1
		chain_time = .79
		_attack(["light","cross","finish"][combo-1],[.13,.16,.23][combo-1],
			[21,25,42][combo-1],[.32,.36,.48][combo-1])
	else:
		var fast := "sprint" in keys and stamina > 1 and axis.length() > .1
		stamina = clampf(stamina + dt * (-14 if fast else (42 if talent == "grace" else 28)), 0, 100)
		travel = Vector3(axis.x, 0, axis.y) * (8.6 if fast else 5.4)
		state.enter("run" if travel.length() > .1 else "idle")


func _clear(point: Vector3) -> bool:
	ray.target_position = ray.to_local(point + Vector3.UP * .95)
	ray.force_raycast_update()
	return not ray.is_colliding()


func _think(dt: float, hero) -> void:
	var stats: Array = STATS[kind]
	var delta: Vector3 = hero.position - position
	delta.y = 0
	var distance := delta.length()
	alerted = alerted or sight.overlaps_body(hero)
	var goal: Vector3 = hero.position
	if not alerted:
		if state.name == "idle" and state.age < 1.1:
			return
		goal = home + Vector3.RIGHT * patrol_side * 2
		if position.distance_to(goal) < .5:
			patrol_side *= -1
			state.enter("idle")
			return
		state.enter("patrol")
	elif distance < float(stats[2]) and _clear(goal):
		direction = delta.normalized()
		if cooldown <= 0:
			if model.enraged:
				if attacks%2 == 0:
					_attack("cyclone",.63,29,1.21)
				else:
					_attack("lunge",.36,20,.81)
				cooldown = 1.55
			else:
				_attack("lunge" if kind == "scout" else "sweep",stats[3],stats[4],1.17)
				cooldown = 2.25
			attacks += 1
		elif kind == "shield":
			state.enter("block")
		else:
			state.enter("retreat")
			travel = -direction * 1.8 + Vector3(0,0,1 if attacks%2 == 0 else -1)
		return
	else:
		state.enter("pursuit")
		# Approach the unguarded lane, then close for a committed thrust.
		if kind == "scout" and distance > 3.4:
			goal.z = clampf(hero.position.z+(1.75 if attacks%2 == 0 else -1.75),-2.4,2.4)
		if kind == "shield" and distance > 4:
			goal.z = clampf(hero.position.z-1.15,-2.4,2.4)
	repath -= dt
	if NavigationServer3D.map_get_iteration_id(agent.get_navigation_map()) == 0:
		return
	if repath <= 0:
		agent.target_position = goal
		repath = .18
	var path := agent.get_next_path_position() - global_position
	path.y = 0
	if path.length() > .03:
		direction = path.normalized()
		travel = direction * float(stats[1])


func _attack(action: String, windup: float, force: int, duration: float) -> void:
	if kind == "player":
		var nearest := 3.15
		for candidate in get_parent().get_children():
			if candidate is CharacterBody3D and candidate != self and candidate.hp > 0:
				var offset: Vector3 = candidate.position-position
				offset.y = 0
				if not view_axis.is_zero_approx() and view_axis.dot(offset.normalized()) < .32:
					continue
				if offset.length() < nearest and _clear(candidate.position):
					direction = offset.normalized()
					nearest = offset.length()
		if riposte > 0:
			force += 35
			riposte = 0
			action = "finish"
		if talent == "fury":
			force = roundi(force*1.3)
	state.enter(action, duration)
	impact = windup
	damage = force
	cue.emit(action if kind == "player" else "warning", position)


func _strike() -> void:
	if state.name == "cyclone":
		for actor in get_parent().get_children():
			if actor is CharacterBody3D and actor.kind == "player" and position.distance_to(actor.position) <= 2.8:
				actor.take_damage(damage,position,false,self)
		return
	for zone in hit.get_overlapping_areas():
		var other = zone.get_parent()
		if other == self or (kind == "player") == (other.kind == "player"):
			continue
		var reach := 3.05 if state.name == "heavy" else float(STATS[kind][2]) + .28
		if position.distance_to(other.position) <= reach and _clear(other.position):
			other.take_damage(damage, position, state.name in ["heavy","finish"],self)
	if kind == "player":
		for body in hit.get_overlapping_bodies():
			if body is RigidBody3D:
				body.apply_central_impulse(direction * 6 + Vector3.UP * 2)
				if state.name == "heavy":
					cue.emit("break", body.position)
					body.queue_free()


func take_damage(amount: int, source: Vector3, heavy: bool, attacker = null) -> void:
	if hp <= 0 or state.name in ["dodge","rage"]:
		return
	alerted = true
	var frontal := direction.dot(position.direction_to(source)) > .15
	var shielding := kind == "shield" and state.name in ["pursuit", "block", "idle"]
	if frontal and ((state.name == "block" and stamina >= 9) or shielding) and not heavy:
		stamina -= 9
		if kind == "player" and state.age < .18 and parry_lock <= 0 and attacker:
			attacker.state.enter("stagger",.82)
			attacker.damage = 0
			attacker.model.flash = .72
			riposte = 1.15
			parry_lock = .6
			cue.emit("parry",position)
		else:
			cue.emit("guard",position)
		return
	hp = maxi(0, hp - amount)
	model.flash = .86
	cue.emit("fall" if hp == 0 else "hit", position)
	if hp == 0:
		state.enter("dead")
		collision_layer = 0
		collision_mask = 0
	elif kind != "captain" or state.name not in ["sweep","lunge","cyclone"]:
		state.enter("hurt", .31 if heavy else .19)
		knockback = source.direction_to(position)*(3.7 if heavy else 1.65)
		damage = 0
