extends SceneTree

const Manager := preload("res://addons/liquid_galaxy/lg_manager.gd")
var failed := false


func check(ok: bool, reason: String) -> void:
	if not ok:
		push_error(reason)
		failed = true


func _initialize() -> void:
	call_deferred("_run")


func _run() -> void:
	var source := preload("res://example/orbit.tscn").instantiate()
	root.add_child(source)
	var receiver := Manager.new()
	root.add_child(receiver)
	receiver.scenes.assign(["orbit", "next"])
	receiver.register_prefab("gem", source.make_gem)
	var camera := Camera3D.new()
	root.add_child(camera)
	receiver.register_camera(camera, source)
	var a: Dictionary = source.get_node("LG").snapshot({"score":1})
	a.session = "a"
	var b := a.duplicate(true)
	b.tick += 2
	b.entities[0].pose[0] += 4
	b.camera[0] += 2
	var pair := {"left":a, "right":b, "alpha":0.5, "events":[]}
	receiver.apply_frame(JSON.parse_string(JSON.stringify(pair)))
	check(receiver.replicas.size() == 1, "spawn")
	check(is_equal_approx(receiver.replicas.moon.position.x, 2.), "interpolation")
	check(is_equal_approx(camera.position.x, 1.), "camera")
	b.entities.clear()
	receiver.apply_frame({"left":b, "right":b, "alpha":0, "events":[]})
	receiver.apply_frame(pair)
	check(receiver.replicas.is_empty(), "no stale resurrection")
	b.scene = "next"
	b.tick += 1
	receiver.apply_frame({"left":b, "right":b, "alpha":0, "events":[]})
	check(receiver.scene == "orbit", "scene needs an epoch")
	b.epoch += 1
	receiver.apply_frame({"left":b, "right":b, "alpha":0, "events":[]})
	check(receiver.scene == "next", "epoch transition")
	a.session = "new"
	receiver.apply_frame({"left":a, "right":a, "alpha":0, "events":[]})
	check(receiver.scene == "orbit" and receiver.replicas.has("moon"), "new session from full state")
	print("Replication ", "FAILED" if failed else "passed")
	quit(1 if failed else 0)
