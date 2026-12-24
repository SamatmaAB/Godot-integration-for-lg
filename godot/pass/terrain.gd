extends Node3D

const Art := preload("res://crossing/visuals.gd")
var gates: Array[StaticBody3D] = []


static func shape(parent: CollisionObject3D, size: Vector3, at: Vector3) -> void:
	var box := BoxShape3D.new()
	box.size = size
	var collider := CollisionShape3D.new()
	collider.shape = box
	collider.position = at
	parent.add_child(collider)


static func crate_model(root: Node3D) -> void:
	var trim := Art.paint("#d7aa6a")
	Art.box(root, Vector3.ONE * .94, Art.paint("#79472c"), Vector3.ZERO)
	for side in [-.38, .38]:
		Art.box(root, Vector3(.99, .10, .99), trim, Vector3(0, side, 0))
		Art.box(root, Vector3(.09, .98, .98), trim, Vector3(side, 0, 0))
	Art.box(root, Vector3(.1, 1.12, .98), trim, Vector3.ZERO).rotation.z = .78


static func scenery(root: Node3D) -> void:
	# The low barricade matches the hole in the navigation mesh.
	Art.box(root, Vector3(1.6, 1.2, 1.6), Art.paint("#625d51"), Vector3(-17, .6, 0))
	Art.box(root, Vector3(1.7, .18, 1.7), Art.paint("#b39f7e"), Vector3(-17, 1.19, 0))


func _ready() -> void:
	var walls := StaticBody3D.new()
	add_child(walls)
	shape(walls, Vector3(74, 1, 8), Vector3(-1, -.5, 0))
	shape(walls, Vector3(1.65, 1.28, 1.65), Vector3(-17, .64, 0))
	for side in [-1, 1]:
		shape(walls, Vector3(1, 4, 8), Vector3(-1 + side * 36, 2, 0))
		shape(walls, Vector3(52, 4, .4), Vector3(-12, 2, side * 3.3))
		shape(walls, Vector3(23, 4, .4), Vector3(24.5, 2, side * 2.1))
	for x in [-2.45, 31.1]:
		var gate := StaticBody3D.new()
		add_child(gate)
		shape(gate, Vector3(.28, 4, 8), Vector3(x, 2, 0))
		gates.append(gate)
	_navigation()


func _navigation() -> void:
	# Shared vertices along every polygon boundary. Leave clearance for the capsule.
	var region := NavigationRegion3D.new()
	var nav := NavigationMesh.new()
	var vertices := PackedVector3Array()
	for x in [-34.5, -18.4, -15.6, 12.5, 34.0]:
		for z in [-2.55, -1.4, 1.4, 2.55]:
			vertices.append(Vector3(x, 0, z))
	nav.vertices = vertices
	for column in range(4):
		for row in range(3):
			if (column == 1 and row == 1) or (column == 3 and row != 1):
				continue
			var i := column * 4 + row
			nav.add_polygon(PackedInt32Array([i, i + 4, i + 5, i + 1]))
	region.navigation_mesh = nav
	add_child(region)
