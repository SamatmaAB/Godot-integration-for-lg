extends Node

const AQUARIUM := preload("res://aquarium.tscn")
const CROSSING := preload("res://crossing/arena.tscn")
const PASS := preload("res://pass/game.tscn")


func _ready() -> void:
	var scene := PASS
	if OS.has_feature("web"):
		var browser := JavaScriptBridge.get_interface("window")
		if browser.liquidGalaxyMode == "crossing":
			scene = CROSSING
		elif browser.liquidGalaxyMode == "aquarium":
			scene = AQUARIUM
		elif browser.liquidGalaxyMode == "example":
			scene = preload("res://example/orbit.tscn")
	get_tree().change_scene_to_packed.call_deferred(scene)
