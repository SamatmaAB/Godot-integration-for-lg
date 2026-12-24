extends RefCounted

# Positive scale, no shear. Rotations use quaternions, never Euler interpolation.
static func vector(v: Vector3) -> Array:
	return [v.x, v.y, v.z]


static func pack(node: Node3D) -> Array:
	var t := node.global_transform
	var q := t.basis.get_rotation_quaternion()
	return vector(t.origin) + [q.x, q.y, q.z, q.w] + vector(t.basis.get_scale())


static func unpack(p: Array) -> Transform3D:
	var rotation := Quaternion(p[3], p[4], p[5], p[6]).normalized()
	return Transform3D(Basis(rotation).scaled_local(Vector3(p[7], p[8], p[9])), Vector3(p[0], p[1], p[2]))


static func pose(a: Array, b: Array, weight: float) -> Transform3D:
	return unpack(a).interpolate_with(unpack(b), weight)


static func scalar(value: Variant) -> bool:
	return typeof(value) in [TYPE_BOOL, TYPE_INT, TYPE_FLOAT, TYPE_STRING]


static func capture(id: String, entry: Dictionary) -> Dictionary:
	var node: Node3D = entry.node
	var result := {"id":id, "prefab":entry.prefab, "pose":pack(node), "props":{}}
	for key in entry.fields:
		var value: Variant = node.get(key)
		if scalar(value):
			result.props[key] = value
	var body: Node = entry.body
	if body is RigidBody3D:
		result.linear = vector(body.linear_velocity)
		result.angular = vector(body.angular_velocity)
	elif body is CharacterBody3D:
		result.linear = vector(body.velocity)
	var animator: AnimationPlayer = entry.animator
	if node.has_method("animation_sample"):
		var sample: Dictionary = node.animation_sample()
		result.clip = sample.clip
		result.cursor = sample.cursor
	elif animator and not animator.assigned_animation.is_empty():
		result.clip = str(animator.assigned_animation)
		result.cursor = animator.current_animation_position
	return result


static func apply(node: Node3D, schema: Dictionary, a: Dictionary, b: Dictionary, weight: float) -> void:
	node.global_transform = pose(a.pose, b.pose, weight)
	for key in schema.fields:
		if not a.props.has(key):
			continue
		var value: Variant = a.props[key]
		if key in schema.continuous and b.props.has(key):
			value = lerpf(value, b.props[key], weight)
		if scalar(value):
			node.set(key, value)
	for key in ["linear", "angular"]:
		if a.has(key):
			var v: Array = a[key]
			node.set_meta(key, Vector3(v[0], v[1], v[2]))
	if a.has("clip") and not schema.animation_path.is_empty():
		var time: float = a.cursor
		if a.clip == b.get("clip") and b.cursor >= time:
			time = lerpf(time, b.cursor, weight)
		if node.has_method("seek_motion"):
			node.seek_motion(a.clip, time)
			return
		var player: AnimationPlayer = node.get_node(schema.animation_path)
		if player.has_animation(a.clip):
			player.callback_mode_process = AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
			if player.assigned_animation != a.clip:
				player.play(a.clip)
			player.seek(time, true)
	if node.has_method("refresh"):
		node.refresh()
