extends Node3D

var satellite: Node3D
var seconds := 0.0


func _ready() -> void:
	$LG.register_camera($Camera, self)
	$LG.register_prefab("gem", make_gem)
	if $LG.role == "display":
		set_physics_process(false)
		return
	$LG.begin_scene("orbit")
	satellite = make_gem()
	add_child(satellite)
	$LG.register_entity("moon", "gem", satellite)


func make_gem() -> Node3D:
	var gem := MeshInstance3D.new()
	gem.mesh = PrismMesh.new()
	return gem


func _physics_process(dt: float) -> void:
	if $LG.role == "master":
		var remote: Dictionary = $LG.controls()
		if remote.frozen:
			return
	seconds += dt
	satellite.position = Vector3(3 * sin(seconds), cos(seconds), 0)
	satellite.rotate_y(dt)
	$LG.publish({})
