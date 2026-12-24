extends SceneTree

var failed := false


func _initialize() -> void:
	call_deferred("_run")


func check(ok: bool, message: String) -> void:
	if not ok:
		failed = true
		push_error(message)


func _run() -> void:
	var game := preload("res://pass/game.tscn").instantiate()
	root.add_child(game)
	game.sound_on = false
	await physics_frame
	check(game.phase == "menu", "menu")
	game.presses.append("confirm")
	game.input_axis = Vector2.RIGHT
	game.held = ["sprint"]
	for i in 30:
		await physics_frame
	check(game.hero.position.x > -26.5 and game.hero.stamina < 99, "sprint")
	game.presses.append("pause")
	await physics_frame
	var pos: Vector3 = game.hero.position
	for i in 12:
		await physics_frame
	check(game.phase == "paused" and game.hero.position == pos, "pause")
	game.presses.append("pause")
	game.held.clear()
	game.input_axis = Vector2.ZERO
	game.presses.append("heavy")
	for i in 50:
		await physics_frame
	check(game.world.get_child_count() == 7, "heavy breaks crate")
	game.hero.position = Vector3(-20, .04, 0)
	var scout = game.actors[1]
	var detour := 0.0
	for i in 170:
		await physics_frame
		detour = maxf(detour, absf(scout.position.z))
	check(detour > 1.1 and scout.position.x < -18, "agent routed around stone")
	game.presses.append("restart")
	for i in 2400:
		await physics_frame
		if game.phase != "play":
			break
		var goal := Vector3(34, 0, 0)
		var distance := INF
		for enemy in game.actors:
			if enemy == game.hero or enemy.hp <= 0:
				continue
			var d: float = game.hero.position.distance_to(enemy.position)
			if d < distance:
				goal = enemy.position
				distance = d
		var x: float = game.hero.position.x
		if x < -15.5 and x > -21 and distance > 3:
			goal = Vector3(-14, 0, -2.45)
		var v: Vector3 = goal - game.hero.position
		game.input_axis = Vector2(v.x, v.z).normalized()
		game.held = ["heavy"] if distance < 2.55 or (i == 30 or (i % 120 == 0 and x > -14 and x < 18)) else []
		if i % 180 == 0:
			print(i, " ", game.hero.position, " ", game.hero.hp, " ", game.stage, " ", game.score)
	check(game.phase == "victory" and game.saved and game.score == 500, "victory")
	game.phase = "play"
	game.hero.take_damage(500, Vector3.ZERO, true)
	for i in 40:
		await physics_frame
	check(game.phase == "defeat", "death")
	game.presses.append("confirm")
	await physics_frame
	check(game.stage == 1 and game.hero.hp == 100, "checkpoint retry")
	game.input_axis = Vector2.RIGHT
	game.held = ["block"]
	await physics_frame
	game.hero.take_damage(15, game.hero.position + Vector3.RIGHT, false)
	check(game.hero.hp == 100 and game.hero.stamina < 95, "frontal guard spends stamina")
	game.held.clear()
	game.presses.append("dodge")
	await physics_frame
	game.hero.take_damage(20, game.hero.position + Vector3.LEFT, true)
	check(game.hero.hp == 100 and game.hero.state.name == "dodge", "dodge immunity")
	game.presses.append("restart")
	await physics_frame
	var guard = game.actors[2]
	guard.take_damage(10, guard.position + Vector3.LEFT, false)
	check(guard.hp == 74, "shield deflects frontal light strike")
	guard.take_damage(10, guard.position + Vector3.LEFT, true)
	check(guard.hp == 64 and guard.state.name == "hurt", "heavy staggers shield")
	game.input_axis = Vector2.ZERO
	game.held = ["block"]
	while game.hitstop > 0:
		await physics_frame
	await physics_frame
	game.hero.take_damage(15,game.hero.position+Vector3.RIGHT,false,guard)
	check(game.hero.riposte > 0 and guard.state.name == "stagger","perfect guard interrupts attack")
	game.held = ["light"]
	while game.hitstop > 0:
		await physics_frame
	await physics_frame
	check(game.hero.state.name == "finish" and game.hero.damage > 50,"riposte spends parry")
	game.presses.append("restart")
	var seen := {}
	for i in 63:
		await physics_frame
		seen[game.hero.state.name] = true
	check(seen.has_all(["light","cross","finish"]),"three attack chain")
	game.held.clear()
	game.presses.append("view")
	game.input_axis = Vector2.UP
	var start_x: float = game.hero.position.x
	for i in 40:
		await physics_frame
	check(game.first_person and not game.hero.model.visible and game.hands.visible,"first person equipment")
	check(game.hero.position.x > start_x and game._info().pov,"first person forward moves east")
	game.presses.append("view")
	await physics_frame
	check(not game.first_person and game.hero.model.visible and not game.hands.visible,"return to follow camera")
	print("Pass integration ", "FAILED" if failed else "passed")
	quit(1 if failed else 0)
