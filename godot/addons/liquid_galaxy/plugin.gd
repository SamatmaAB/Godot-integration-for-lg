@tool
extends EditorPlugin


func _enter_tree() -> void:
	add_custom_type("LGManager", "Node", preload("lg_manager.gd"), get_editor_interface().get_base_control().get_theme_icon("Node", "EditorIcons"))


func _exit_tree() -> void:
	remove_custom_type("LGManager")
