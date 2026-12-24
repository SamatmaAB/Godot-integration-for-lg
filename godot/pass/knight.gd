extends Node3D

const Ring := preload("res://pass/art/ring.gd")
const RIGS := {
	"player": preload("res://pass/assets/Knight.glb"),
	"scout": preload("res://pass/assets/Skeleton_Rogue.glb"),
	"shield": preload("res://pass/assets/Skeleton_Warrior.glb"),
	"captain": preload("res://pass/assets/Barbarian.glb")
}
const CLIPS := {
	"light":"1H_Melee_Attack_Slice_Horizontal", "cross":"1H_Melee_Attack_Slice_Diagonal",
	"finish":"1H_Melee_Attack_Chop", "heavy":"1H_Melee_Attack_Chop",
	"sweep":"1H_Melee_Attack_Slice_Horizontal", "lunge":"1H_Melee_Attack_Stab",
	"cyclone":"2H_Melee_Attack_Spin", "rage":"Cheer", "block":"Blocking",
	"dodge":"Dodge_Forward", "hurt":"Hit_A", "dead":"Death_A", "stagger":"Hit_A"
}
const FIELDS := ["health","maximum","motion","blend","impact","duration","enraged","flash"]
var health := 100
var maximum := 100
var blend := 0.0
var motion := 0.0
var impact := 0.0
var duration := 0.0
var flash := 0.0
var enraged := false
var player: AnimationPlayer
var tree: AnimationTree
var kind: String
var action := "idle"
var cursor := 0.0
var pose := AnimationNodeAnimation.new()
var stride := AnimationNodeAnimation.new()
var materials: Array[ShaderMaterial] = []
var warning: MeshInstance3D
var trail: MeshInstance3D
var vitality: Node3D
var fill: MeshInstance3D

func build(species: String) -> void:
	kind = species
	var rig: Node3D = RIGS[kind].instantiate()
	add_child(rig)
	rig.scale *= {"player":1.05,"scout":.97,"shield":1.1,"captain":1.42}[kind]
	var skeleton: Skeleton3D = rig.get_node("Rig/Skeleton3D")
	# The Adventurers ship with all alternative loadouts on their hand sockets.
	for slot in ["handslot_l","handslot_r"]:
		if skeleton.has_node(slot):
			for gear in skeleton.get_node(slot).get_children():
				if gear.name not in ["1H_Sword","Badge_Shield","2H_Axe"]:
					gear.free()
	if kind == "scout":
		_equip(skeleton,"handslot.r",preload("res://pass/assets/Skeleton_Blade.gltf"))
	elif kind == "shield":
		_equip(skeleton,"handslot.r",preload("res://pass/assets/Skeleton_Axe.gltf"))
		_equip(skeleton,"handslot.l",preload("res://pass/assets/Skeleton_Shield_Large_A.gltf"))
	var surfaces := {}
	for part: MeshInstance3D in rig.find_children("*","MeshInstance3D",true,false):
		var source: StandardMaterial3D = part.get_active_material(0)
		if not source.albedo_texture:
			continue # Preserve the skeletons' emissive eye material.
		var metallic := "Sword" in part.name or "Axe" in part.name or "Helmet" in part.name
		var key := str(source.albedo_texture.get_instance_id()) + str(metallic)
		if not surfaces.has(key):
			var surface := ShaderMaterial.new()
			surface.shader = preload("res://pass/art/hero.gdshader")
			surface.set_shader_parameter("atlas",source.albedo_texture)
			surface.set_shader_parameter("steel",.42 if metallic else .04)
			surfaces[key] = surface
			materials.append(surface)
		part.material_override = surfaces[key]
	# The tree reads the imported AnimationPlayer library. Only the synchronized
	# simulation clock advances it, including on the first frame after reconnect.
	player = rig.get_node("AnimationPlayer")
	player.callback_mode_process = AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
	tree = AnimationTree.new()
	rig.add_child(tree)
	tree.anim_player = tree.get_path_to(player)
	tree.callback_mode_process = AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
	var graph := AnimationNodeBlendTree.new()
	var idle := AnimationNodeAnimation.new()
	idle.animation = "Idle"
	stride.animation = "Running_A"
	pose.animation = "Idle"
	_track(graph,"Rest", idle)
	_track(graph,"Stride",stride)
	_track(graph,"Action",pose)
	_mix(graph,"Movement","RestSeek","StrideSeek")
	_mix(graph,"Combat","Movement","ActionSeek")
	graph.connect_node("output",0,"Combat")
	tree.tree_root = graph
	tree.active = true
	_indicators()


func _track(graph: AnimationNodeBlendTree, id: String, track: AnimationNodeAnimation) -> void:
	graph.add_node(id,track)
	graph.add_node(id+"Seek",AnimationNodeTimeSeek.new())
	graph.connect_node(id+"Seek",0,id)


func _mix(graph: AnimationNodeBlendTree, id: String, a: String, b: String) -> void:
	graph.add_node(id,AnimationNodeBlend2.new())
	graph.connect_node(id,0,a)
	graph.connect_node(id,1,b)


func _equip(skeleton: Skeleton3D, bone: String, scene: PackedScene) -> void:
	var slot := BoneAttachment3D.new()
	skeleton.add_child(slot)
	slot.bone_name = bone
	slot.add_child(scene.instantiate())


func _indicators() -> void:
	var shade := MeshInstance3D.new()
	var plane := PlaneMesh.new()
	plane.size = Vector2(1.7,1.52)
	shade.mesh = plane
	var mat := ShaderMaterial.new()
	mat.shader = preload("res://pass/art/shade.gdshader")
	shade.material_override = mat
	shade.position.y = .045
	add_child(shade)
	warning = Ring.arc(.94,TAU,Color("#ff5837da"))
	trail = Ring.arc(.88,2.1,Color("#fff0aad4" if kind == "player" else "#ff7045da"))
	add_child(warning)
	add_child(trail)
	warning.visible = false
	trail.visible = false
	if kind != "player":
		vitality = Node3D.new()
		add_child(vitality)
		vitality.position.y = 3.08 if kind == "captain" else 2.28
		var art := preload("res://crossing/visuals.gd")
		art.box(vitality,Vector3(1.19,.10,.02),art.paint("#1f1522",true),Vector3.ZERO)
		fill = art.box(vitality,Vector3(1.13,.055,.025),art.paint("#ff7057",true),Vector3(0,0,.018))


func animate(next: String, age: float, windup: float) -> void:
	impact = windup
	seek_motion(next,age)


func animation_sample() -> Dictionary:
	return {"clip":action,"cursor":cursor}


func seek_motion(next: String, age: float) -> void:
	action = next
	cursor = age
	if not tree or not is_inside_tree():
		return
	stride.animation = "Walking_Backwards" if action == "retreat" else ("Walking_A" if action == "patrol" else "Running_A")
	pose.animation = CLIPS.get(action,"Idle")
	if kind == "captain" and action == "sweep":
		pose.animation = "2H_Melee_Attack_Chop"
	var length := player.get_animation(pose.animation).length
	var amount := smoothstep(0,.059,age) if CLIPS.has(action) else 0.0
	var ratio := clampf(age / maxf(.01,duration),0,1)
	var attack := action in ["light","cross","finish","heavy","sweep","lunge","cyclone"]
	if attack:
		# Align the contact frame with the damage window even for enraged attacks.
		ratio = .47*age/impact if age < impact else .47+.53*clampf((age-impact)/maxf(.01,duration-impact),0,1)
	if duration > 0 and action != "dead":
		amount *= smoothstep(0,.09,duration-age)
	var t := ratio*length if duration > 0 else minf(age,length)
	if action == "block":
		t = fmod(age,length)
	tree.set("parameters/RestSeek/seek_request", fmod(motion,player.get_animation("Idle").length))
	tree.set("parameters/StrideSeek/seek_request",fmod(motion,player.get_animation(stride.animation).length))
	tree.set("parameters/ActionSeek/seek_request",t)
	tree.set("parameters/Movement/blend_amount",blend)
	tree.set("parameters/Combat/blend_amount",amount)
	tree.advance(0)
	for mat in materials:
		mat.set_shader_parameter("flash",flash)
		mat.set_shader_parameter("rage",float(enraged))
	if vitality:
		vitality.visible = health > 0 and (attack or health < maximum or action in ["pursuit","block"])
		var camera := get_viewport().get_camera_3d()
		vitality.global_rotation = Vector3(0,camera.global_rotation.y,0) if camera else Vector3.ZERO
		fill.scale.x = clampf(float(health)/maximum,.001,1)
		fill.position.x = -.565*(1-fill.scale.x)
	warning.visible = kind != "player" and attack and age < impact
	if warning.visible:
		warning.position.y = .065
		warning.scale = Vector3.ONE * lerpf(.55,2.8 if kind == "captain" else 1.8,age/impact)
	trail.visible = attack and absf(age-impact) < .125
	if trail.visible:
		var u := (age-impact+.125)*4
		var reach := 2.55 if kind == "captain" else 1.88
		trail.position.y = 1.08
		trail.rotation = Vector3(0,(u-.5)*3.1,.24 if action != "cross" else -.42)
		trail.scale = Vector3.ONE * reach * (.74+.26*sin(u*PI))
