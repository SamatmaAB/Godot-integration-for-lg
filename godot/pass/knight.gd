extends "res://crossing/fighter.gd"

# Rigid armour pieces attached to animated shoulder bones. The same view is
# sampled on the authority and replicas, with no locally advancing clock.
var health := 100
var maximum := 100
var blend := 0.0
var motion := 0.0
var impact_time := 0.0
var player := AnimationPlayer.new()
var species: String


func build(kind: String) -> void:
	super.build(kind)
	species = kind
	var rig := Skeleton3D.new()
	rig.name = "Rig"
	_body.name = "Torso"
	_body.add_child(rig)
	for arm in [_arm, _left_arm]:
		var bone := "Blade" if arm == _arm else "Guard"
		var index := rig.add_bone(bone)
		rig.set_bone_rest(index, arm.transform)
		rig.reset_bone_pose(index)
		var mount := BoneAttachment3D.new()
		rig.add_child(mount)
		mount.bone_name = bone
		arm.reparent(mount, false)
		arm.transform = Transform3D.IDENTITY
	player.name = "Animation"
	add_child(player)
	player.callback_mode_process = AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
	var library := AnimationLibrary.new()
	for action in ["idle", "run", "retreat", "patrol", "pursuit", "block", "light", "heavy",
			"sweep", "lunge", "hurt", "dead", "dodge"]:
		var clip := Animation.new()
		clip.length = 1.0
		for bone in ["Blade", "Guard"]:
			var track := clip.add_track(Animation.TYPE_ROTATION_3D)
			clip.track_set_path(track, NodePath("Torso/Rig:" + bone))
			var rest := Vector3(-.13, 0, -.24) if bone == "Blade" else Vector3(.16, 0, .2)
			var peak := rest
			var end := rest
			if action in ["light", "heavy", "sweep", "lunge"] and bone == "Blade":
				peak = Vector3(-2.05 if action == "heavy" else -1.54, -1.32, -.6)
				end = Vector3(-.35, 1.44, -.38)
			elif action == "block":
				rest = Vector3(-.78, -.65, -.66) if bone == "Blade" else Vector3(-1.1, .25, .04)
				peak = rest
				end = rest
			elif action == "hurt":
				peak = Vector3(-.57, .1, -1 if bone == "Blade" else 1)
			clip.rotation_track_insert_key(track, 0, Quaternion.from_euler(rest))
			clip.rotation_track_insert_key(track, .42, Quaternion.from_euler(peak))
			clip.rotation_track_insert_key(track, .58, Quaternion.from_euler(end))
			clip.rotation_track_insert_key(track, 1, Quaternion.from_euler(rest))
		library.add_animation(action, clip)
	player.add_animation_library("", library)


func animate(action: String, age: float, windup: float) -> void:
	impact_time = windup
	if player.assigned_animation != action:
		player.play(action)
	var time := minf(1, age * 4)
	if action in ["light", "heavy", "sweep", "lunge"]:
		time = .5 * age / windup if age < windup else .5 + minf(.5, (age - windup) * 2)
	elif action == "dead":
		time = minf(1, age * 2)
	elif action == "dodge":
		time = minf(1, age / .31)
	player.seek(time, true)
	refresh()


func refresh() -> void:
	var action := player.assigned_animation
	var t := player.current_animation_position
	var cycle := sin(motion * 9.0) * blend
	_body.rotation = Vector3.ZERO
	_body.position.y = absf(cycle) * .08 + sin(motion * 3) * .015
	_legs[0].rotation.x = cycle * .72
	_legs[1].rotation.x = -cycle * .72
	_cape.rotation.x = -.22 - absf(cycle) * .48 + sin(motion * 8) * .12
	_signal.visible = false
	if action in ["light", "heavy", "sweep", "lunge"]:
		_signal.visible = (not _player and t < .5) or (_player and t >= .5 and t < .7)
		var radius := 3.0 if action == "heavy" or species == "captain" else 2.25
		_signal.scale = Vector3(radius, 1, radius)
		_signal.rotation.y = -PI / 2
		_signal_paint.albedo_color = Color(1, .85 if _player else .45, .28, .4 + t * .77)
		_body.rotation.y = .48 * sin(t * TAU)
	elif action == "dead":
		_body.rotation.z = smoothstep(0, 1, t) * 1.47
		_body.position.y = .26 * t
	elif action == "dodge":
		_body.rotation.x = sin(t * PI) * .92
		_body.position.y = -.21 * sin(t * PI)
	elif action == "hurt":
		_body.rotation.x = -sin(t * PI) * .41
	_hp_fill.scale.x = maxf(.01, float(health) / maximum)
	_hp_fill.position.x = -.415 * (1 - _hp_fill.scale.x)
