extends SceneTree

const Manager := preload("res://addons/liquid_galaxy/lg_manager.gd")
var failed := false


func check(ok: bool, name: String) -> void:
	if not ok:
		push_error(name)
		failed = true


func _initialize() -> void:
	call_deferred("_run")


func _run() -> void:
	var game := preload("res://pass/game.tscn").instantiate()
	root.add_child(game)
	game.sound_on = false
	var display := Manager.new()
	root.add_child(display)
	display.scenes = game.lg.scenes
	display.register_prefab("crate", game._crate)
	for kind in game.Actor.STATS:
		display.register_prefab(kind, game._knight.bind(kind), ["health","maximum","motion","blend"],
			["motion","blend"], "Animation")
	var view := Camera3D.new()
	var container := Node3D.new()
	root.add_child(container)
	container.add_child(view)
	display.register_camera(view, container)
	var a: Dictionary = game.lg.snapshot({})
	a.session = "test"
	a.time = 100
	var b: Dictionary = a.duplicate(true)
	b.tick = 2
	b.time = 135
	b.camera[0] += 2
	b.entities[0].pose[0] += 4
	b.entities[0].cursor = .5
	var pair: Dictionary = JSON.parse_string(JSON.stringify({"left":a, "right":b, "alpha":.5, "events":[]}))
	display.apply_frame(pair)
	check(display.replicas.size() == 7, "spawn")
	check(is_equal_approx(view.position.x, game.get_node("Camera").position.x + 1), "camera")
	var knight = display.replicas.player
	check(is_equal_approx(knight.position.x, game.hero.position.x + 2), "translation")
	check(is_equal_approx(knight.player.current_animation_position,.25), "animation time")
	check(display.replicas.crate_8.has_meta("angular"), "body motion")
	check(container.find_children("*","CollisionObject3D", true, false).is_empty(), "no physics")
	b.entities.clear()
	display.apply_frame({"left":b, "right":b, "alpha":0, "events":[]})
	display.apply_frame(pair)
	check(display.replicas.is_empty(), "no stale resurrection")
	b.scene = "bridge"
	b.tick = 3
	display.apply_frame({"left":b, "right":b, "alpha":0, "events":[]})
	check(display.scene == "lookout", "implicit scene change rejected")
	b.epoch += 1
	display.apply_frame({"left":b, "right":b, "alpha":0, "events":[]})
	check(display.scene == "bridge", "transition")
	var start := Transform3D(Basis(Vector3.UP, 3.1), Vector3.ZERO)
	var end := Transform3D(Basis(Vector3.UP, -3.1), Vector3.ZERO)
	view.transform = start
	var left := Manager.Codec.pack(view)
	view.transform = end
	var mid := Manager.Codec.pose(left, Manager.Codec.pack(view), .5)
	check(mid.basis.z.z < -.99, "shortest rotation")
	print("Replication ", "FAILED" if failed else "passed")
	quit(1 if failed else 0)
