extends RefCounted

const FOV := 75.0
const NEAR := 1.0
const FAR := 10000.0


static func tile_bounds(rig: Dictionary) -> Rect2:
	var top := NEAR * tan(deg_to_rad(FOV / 2.0))
	var pixel_size := 2.0 * top / float(rig.worldHeight)
	var full_left := -float(rig.worldWidth) * pixel_size / 2.0
	var left := full_left + (int(rig.screenId) - 1) * float(rig.screenWidth) * pixel_size
	# Rect2 starts at the lower left in camera space, where positive Y points up.
	return Rect2(left, -top, float(rig.screenWidth) * pixel_size, float(rig.screenHeight) * pixel_size)


static func configure(camera: Camera3D, rig: Dictionary, clip_near := NEAR) -> void:
	var tile := tile_bounds(rig)
	# Lock horizontal rays even when a fractional backing scale rounds to odd pixels.
	camera.keep_aspect = Camera3D.KEEP_HEIGHT
	var viewport := camera.get_viewport().get_visible_rect().size
	var height := tile.size.x * viewport.y / viewport.x if viewport.x > 0 and viewport.y > 0 else tile.size.y
	# Keep every off-axis ray fixed as the near plane moves for close equipment.
	var factor := clip_near / NEAR
	camera.set_frustum(height*factor, tile.get_center()*factor, clip_near, FAR)


static func apply_pose(camera: Camera3D, world_height: float, pose: Dictionary, zoom: float) -> void:
	var distance := world_height / (2.0 * tan(deg_to_rad(FOV / 2.0)))
	camera.position = Vector3(float(pose.x), float(pose.y), distance * zoom)
	camera.look_at(Vector3.ZERO)
