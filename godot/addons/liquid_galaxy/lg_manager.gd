extends Node

const Codec := preload("replication.gd")
const RigProjection := preload("projection.gd")

signal transition(scene: String)
signal presented(properties: Dictionary)
signal event_received(kind: String, properties: Dictionary)

@export_range(1, 6) var ticks_per_snapshot := 2
@export var scenes: Array[String] = []
var role := "standalone"
var rig := {}
var tick := 0
var epoch := 0
var scene := ""
var debug := false
var bridge: JavaScriptObject
var camera: Camera3D
var replicas := {}
var _fit := false
var clip_near := RigProjection.NEAR
var _sources := {}
var _schemas := {}
var _events := []
var _sequence := 0
var _session := ""
var _root: Node3D
var codec_usec := 0


func _ready() -> void:
	if OS.has_feature("web"):
		bridge = JavaScriptBridge.get_interface("lg")
	if bridge:
		var config: Dictionary = JSON.parse_string(bridge.config())
		role = config.role
		debug = config.debug
		if role == "display":
			rig = config.rig
			_fit = config.fit
	set_process(role == "display")


func register_camera(view: Camera3D, replica_root: Node3D) -> void:
	camera = view
	_root = replica_root
	if role == "display":
		if _fit:
			get_viewport().size_changed.connect(_resize)
		_resize()


func _resize() -> void:
	var size := get_viewport().get_visible_rect().size
	if _fit and size.x > 0 and size.y > 0:
		rig.screenWidth = size.x
		rig.screenHeight = size.y
		rig.worldWidth = size.x * rig.screens
		rig.worldHeight = size.y
	RigProjection.configure(camera, rig, clip_near)


func set_clip_near(distance: float) -> void:
	if clip_near == distance:
		return
	clip_near = distance
	if role == "display":
		_resize()
	else:
		camera.near = distance


func register_prefab(id: String, factory: Callable, fields := [], continuous := [], animation_path := "") -> void:
	_schemas[id] = {"factory":factory, "fields":fields, "continuous":continuous, "animation_path":animation_path}


func register_entity(id: String, prefab: String, node: Node3D, body: Node = null, animator: AnimationPlayer = null) -> void:
	assert(_schemas.has(prefab) and not _sources.has(id))
	_sources[id] = {"node":node, "prefab":prefab, "fields":_schemas[prefab].fields,
		"body":body if body else node, "animator":animator}
	node.tree_exiting.connect(func(): _sources.erase(id), CONNECT_ONE_SHOT)


func begin_scene(id: String) -> void:
	assert(id in scenes)
	scene = id
	epoch += 1
	tick = 0
	_sequence = 0
	_events.clear()


func send_event(kind: String, props: Dictionary) -> void:
	if role == "master":
		_sequence += 1
		_events.append({"v":1, "epoch":epoch, "seq":_sequence, "kind":kind, "props":props})


func controls() -> Dictionary:
	return JSON.parse_string(bridge.controls())


func snapshot(properties: Dictionary) -> Dictionary:
	var entities := []
	for id in _sources:
		var entry: Dictionary = _sources[id]
		if not entry.node.is_queued_for_deletion():
			entities.append(Codec.capture(id, entry))
	return {"v":1, "epoch":epoch, "scene":scene, "tick":tick, "props":properties,
		"camera":Codec.pack(camera), "entities":entities}


func publish(properties: Dictionary) -> void:
	tick += 1
	if role != "master" or tick % ticks_per_snapshot != 0:
		return
	var start := Time.get_ticks_usec()
	for event in _events:
		event.tick = tick
	var encoded := JSON.stringify({"frame":snapshot(properties), "events":_events})
	codec_usec = Time.get_ticks_usec() - start
	bridge.publish(encoded)
	_events.clear()


func _process(_dt: float) -> void:
	var data: String = bridge.pull()
	if not data.is_empty():
		var start := Time.get_ticks_usec()
		apply_frame(JSON.parse_string(data))
		codec_usec = Time.get_ticks_usec() - start


func apply_frame(packet: Dictionary) -> void:
	var a: Dictionary = packet.left
	var b: Dictionary = packet.right
	var weight: float = packet.alpha
	if a.scene not in scenes or a.scene != b.scene or a.epoch != b.epoch or a.session != b.session:
		return
	if _session == a.session and (a.epoch < epoch or (a.epoch == epoch and (a.tick < tick or a.scene != scene))):
		return
	if _session != a.session or epoch != a.epoch:
		_session = a.session
		epoch = a.epoch
		scene = a.scene
		for node in replicas.values():
			node.free()
		replicas.clear()
		transition.emit(scene)
	tick = a.tick
	camera.global_transform = Codec.pose(a.camera, b.camera, weight)
	var future := {}
	for item in b.entities:
		future[item.id] = item
	var alive := {}
	for item in a.entities:
		if not _schemas.has(item.prefab):
			continue
		var schema: Dictionary = _schemas[item.prefab]
		alive[item.id] = true
		if not replicas.has(item.id):
			var visual: Node3D = schema.factory.call()
			_root.add_child(visual)
			replicas[item.id] = visual
		var next: Dictionary = future.get(item.id, item)
		Codec.apply(replicas[item.id], schema, item, next if next.prefab == item.prefab else item, weight)
	for id in replicas.keys():
		if not alive.has(id):
			replicas[id].free()
			replicas.erase(id)
	for event in packet.events:
		event_received.emit(event.kind, event.props)
	presented.emit(a.props)


func report(data: Dictionary) -> void:
	if not debug:
		return
	data.merge({"tick":tick, "epoch":epoch, "codecUs":codec_usec, "fps":Engine.get_frames_per_second(),
		"draws":Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME),
		"primitives":Performance.get_monitor(Performance.RENDER_TOTAL_PRIMITIVES_IN_FRAME),
		"textures":Performance.get_monitor(Performance.RENDER_TEXTURE_MEM_USED),
		"physicsMs":1000 * Performance.get_monitor(Performance.TIME_PHYSICS_PROCESS),
		"memory":Performance.get_monitor(Performance.MEMORY_STATIC)})
	bridge.report(JSON.stringify(data))
