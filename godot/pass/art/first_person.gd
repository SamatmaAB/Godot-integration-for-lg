extends Node3D

# Use the knight's real loadout in camera space, shared by every frustum.
# The action clock comes from the same sample as the external skeleton.
var blade: MeshInstance3D
var shield: MeshInstance3D

func _ready() -> void:
	visible = false


func present(avatar: Node3D) -> void:
	if not blade:
		blade = _gear(avatar,"1H_Sword")
		shield = _gear(avatar,"Badge_Shield")
	var now: float = avatar.motion
	var bob := float(avatar.blend)*.024*sin(now*14.)
	var swing := 0.
	var lift := 0.
	var guard := 0.
	if avatar.action in ["light","cross","finish","heavy"]:
		var t := clampf(avatar.cursor/maxf(.01,avatar.duration),0,1)
		var contact: float = avatar.impact/avatar.duration
		swing = smoothstep(contact-.21,contact+.1,t)*(1.-smoothstep(contact+.1,1.,t))
		lift = smoothstep(0.,contact-.13,t)*(1.-smoothstep(contact-.13,contact+.03,t))
	elif avatar.action == "block":
		guard = smoothstep(0,.08,avatar.cursor)
	var cut := .89*lift-.22*swing if avatar.action == "cross" else swing
	blade.position = Vector3(.24-.37*cut,-.345+bob+.18*lift,-.59-.08*swing)
	blade.rotation = Vector3(-.42-.72*swing,.13,-.25+1.47*cut-.36*lift)
	blade.scale = Vector3.ONE*.39
	shield.position = Vector3(-.25+.17*guard,-.37+bob+.24*guard,-.57-.09*guard)
	shield.rotation = Vector3(-.2,.53-.48*guard,.16)
	shield.scale = Vector3.ONE*.55


func _gear(avatar: Node3D,id: String) -> MeshInstance3D:
	var part: MeshInstance3D = avatar.find_child(id,true,false)
	var gear := MeshInstance3D.new()
	add_child(gear)
	gear.mesh = part.mesh
	gear.material_override = part.material_override
	gear.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	return gear
