extends RefCounted

static func arc(inner: float, angle: float, color: Color) -> MeshInstance3D:
	var mesh := ImmediateMesh.new()
	var material := StandardMaterial3D.new()
	material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	material.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	material.cull_mode = BaseMaterial3D.CULL_DISABLED
	material.albedo_color = color
	mesh.surface_begin(Mesh.PRIMITIVE_TRIANGLE_STRIP,material)
	for i in 41:
		var a := angle * (float(i) / 40 - .5)
		var v := Vector3(sin(a),0,cos(a))
		mesh.surface_add_vertex(v)
		mesh.surface_add_vertex(v*inner)
	mesh.surface_end()
	var result := MeshInstance3D.new()
	result.mesh = mesh
	result.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	return result
