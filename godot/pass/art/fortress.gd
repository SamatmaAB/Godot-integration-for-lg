extends Node3D

const Art := preload("res://crossing/visuals.gd")
const Layout := preload("res://pass/art/layout.gd")
const BOX := preload("res://pass/assets/box_large.glb")
var gates := []
var lamps := []
var ground: ShaderMaterial
var motes: ShaderMaterial
var sun := DirectionalLight3D.new()
var detail: Array[Node3D] = []
var quality := ""

static func crate(root: Node3D) -> void:
	var box := BOX.instantiate()
	root.add_child(box)
	box.position.y = -.49
	box.scale *= .65


func _stone(floor_surface: bool) -> ShaderMaterial:
	var mat := ShaderMaterial.new()
	mat.shader = preload("res://pass/art/stone.gdshader")
	mat.set_shader_parameter("atlas",preload("res://pass/assets/dungeon_texture.png"))
	mat.set_shader_parameter("deck",preload("res://pass/assets/deck.png"))
	mat.set_shader_parameter("floor_surface",floor_surface)
	return mat


func _ready() -> void:
	var env := WorldEnvironment.new()
	env.environment = Environment.new()
	var panorama := ShaderMaterial.new()
	panorama.shader = preload("res://pass/art/sky.gdshader")
	panorama.set_shader_parameter("mountains",Art.BACKDROP)
	env.environment.sky = Sky.new()
	env.environment.sky.sky_material = panorama
	env.environment.background_mode = Environment.BG_SKY
	env.environment.reflected_light_source = Environment.REFLECTION_SOURCE_DISABLED
	env.environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.environment.ambient_light_color = Color("#c3c9fa")
	env.environment.ambient_light_energy = .56
	add_child(env)
	add_child(sun)
	sun.light_color = Color("#ffd2a0")
	sun.light_energy = 1.14
	sun.rotation_degrees = Vector3(-42,-41,0)
	sun.directional_shadow_max_distance = 19
	sun.directional_shadow_mode = DirectionalLight3D.SHADOW_ORTHOGONAL
	var rim := DirectionalLight3D.new()
	add_child(rim)
	rim.light_color = Color("#ffb56b")
	rim.light_energy = .94
	rim.rotation_degrees = Vector3(-21,144,0)
	ground = _stone(true)
	var stone := _stone(false)
	var layout := Layout.new()
	for id in layout.groups:
		var scene = load("res://pass/assets/"+id+".glb").instantiate()
		# Group by nearby sections for frustum culling on the outer displays.
		var chunks := {}
		for transform3d in layout.groups[id]:
			var chunk := floori(transform3d.origin.x/12.)
			if not chunks.has(chunk):
				chunks[chunk] = []
			chunks[chunk].append(transform3d)
		for part: MeshInstance3D in scene.find_children("*","MeshInstance3D",true,false):
			for chunk in chunks.values():
				var batch := _batch(part.mesh,chunk,part.transform)
				batch.material_override = ground if id.begins_with("floor_") and not id.contains("foundation") else stone
				if id in ["barrel_small_stack","rubble_half","candle_triple"]:
					detail.append(batch)
					batch.visibility_range_end = 15
		scene.free()
	for x in [-2.45,31.1]:
		var gate := preload("res://pass/assets/wall_gated.glb").instantiate()
		add_child(gate)
		gate.position = Vector3(x,-.9,0)
		gate.rotation.y = PI/2
		gate.scale = Vector3(1.14 if x>0 else 1.88,.89,.42)
		gates.append(gate)
	var points := []
	for x in Layout.LIGHTS:
		var z := -1.68 if x>12 else -3.23
		var flame := Art.mesh(self,Art.faceted(6,4),Art.paint("#ffb02e",true),Vector3(x,1.97,z))
		flame.scale = Vector3(.36,.32,.36)
		lamps.append(flame)
		var light := OmniLight3D.new()
		add_child(light)
		light.position = Vector3(x,2.03,z+.19)
		light.light_energy = 3
		light.omni_range = 3.1
		light.light_color = Color("#ff882f")
		light.distance_fade_enabled = true
		light.distance_fade_begin = 9
		detail.append(light)
		for i in 18:
			points.append(Transform3D(Basis.IDENTITY,Vector3(x+sin(i*4.2)*2,.22,z+cos(i*9.7)*1.28)))
	var fleck := QuadMesh.new()
	fleck.size = Vector2(.056,.076)
	motes = ShaderMaterial.new()
	motes.shader = preload("res://pass/art/motes.gdshader")
	var embers := _batch(fleck,points,Transform3D.IDENTITY)
	embers.extra_cull_margin = 5
	embers.material_override = motes
	embers.cast_shadow = 0
	detail.append(embers)


func _batch(mesh: Mesh, items: Array, offset: Transform3D) -> MultiMeshInstance3D:
	var batch := MultiMeshInstance3D.new()
	var multi := MultiMesh.new()
	multi.transform_format = MultiMesh.TRANSFORM_3D
	multi.mesh = mesh
	multi.instance_count = items.size()
	for i in items.size():
		multi.set_instance_transform(i,items[i]*offset)
	batch.multimesh = multi
	add_child(batch)
	return batch


func present(info: Dictionary, preset: String) -> void:
	if preset != quality:
		quality = preset
		for item in detail:
			item.visible = quality != "low"
		sun.shadow_enabled = quality == "high"
		get_viewport().mesh_lod_threshold = 3.5 if quality == "low" else (1.0 if quality == "high" else 2.0)
	gates[0].position.y = 4.8 if info.stage >= 1 else -.9
	gates[1].position.y = 4.8 if info.stage == 3 else -.9
	ground.set_shader_parameter("clock",info.time)
	motes.set_shader_parameter("clock",info.time)
	for flame in lamps:
		flame.scale.y = .33 + .065*sin(info.time*16.+flame.position.x)
