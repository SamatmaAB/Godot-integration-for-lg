extends Node3D

var satellite: Node3D
var seconds := 0.0
var direction := 1
var paused := false


func _ready() -> void:
	$LG.register_camera($Camera, self)
	$LG.register_prefab("gem", make_gem)
	if $LG.role == "display":
		$LG.presented.connect(_presented)
		set_physics_process(false)
		return
	$LG.begin_scene("orbit")
	satellite = make_gem()
	add_child(satellite)
	$LG.register_entity("moon", "gem", satellite)


func make_gem() -> Node3D:
	var gem := MeshInstance3D.new()
	gem.mesh = PrismMesh.new()
	var material := StandardMaterial3D.new()
	material.albedo_color = Color("#45e6c3")
	gem.material_override = material
	return gem


func _presented(state: Dictionary) -> void:
	if $LG.debug and $LG.replicas.has("moon"):
		$LG.report({"x":$LG.replicas.moon.position.x, "paused":state.paused, "direction":state.direction})


func _input(event: InputEvent) -> void:
	if $LG.role != "standalone" or not event is InputEventKey or not event.pressed or event.echo:
		return
	if event.keycode in [KEY_ENTER, KEY_KP_ENTER]:
		direction *= -1
	if event.keycode == KEY_ESCAPE:
		paused = not paused


func _physics_process(dt: float) -> void:
	if $LG.role == "master":
		var remote: Dictionary = $LG.controls()
		if remote.frozen:
			return
		if "confirm" in remote.press:
			direction *= -1
		if "pause" in remote.press:
			paused = not paused
	if not paused:
		seconds += dt * direction
		satellite.position = Vector3(5 * sin(seconds), cos(seconds), 0)
		satellite.rotate_y(dt * direction)
	$LG.publish({"paused":paused, "direction":direction})
