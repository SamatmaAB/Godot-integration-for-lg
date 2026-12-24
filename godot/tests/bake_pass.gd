extends SceneTree
# Bake the actual modular triangles into an orthographic receiver atlas.
# R stores sky visibility, G stores warm local illumination. No GI runtime.
const Layout := preload("res://pass/art/layout.gd")
const SIZE := Vector2i(2048,256)
var atlas := Image.create_empty(SIZE.x,SIZE.y,false,Image.FORMAT_RGB8)

func _initialize():
	var layout := Layout.new()
	atlas.fill(Color.RED)
	for id in layout.groups:
		if id.begins_with("floor"):
			continue
		var scene = load("res://pass/assets/"+id+".glb").instantiate()
		for part in scene.find_children("*","MeshInstance3D",true,false):
			var faces: PackedVector3Array = part.mesh.get_faces()
			for transform in layout.groups[id]:
				if transform.origin.z < -8:
					continue
				var vertices: PackedVector3Array = (transform*part.transform)*faces
				for i in range(0,faces.size(),3):
					_triangle(_project(vertices[i]),_project(vertices[i+1]),_project(vertices[i+2]))
		scene.free()
	for x in SIZE.x:
		var wx := float(x)/SIZE.x*80-40
		var dist := absf(wx-snappedf(wx,8))
		for y in SIZE.y:
			var wz := float(y)/SIZE.y*10-5
			var glow := exp(-.46*Vector2(dist,wz+(1.68 if wx>12 else 3.23)).length_squared())
			atlas.set_pixel(x,y,Color(atlas.get_pixel(x,y).r,glow,0))
	atlas.resize(1024,128,Image.INTERPOLATE_LANCZOS)
	quit(atlas.save_png("res://pass/assets/deck.png"))


func _project(p: Vector3) -> Vector2:
	return (Vector2(p.x,p.z)+Vector2(.72,.83)*p.y+Vector2(40,5))*25.6


func _triangle(a: Vector2,b: Vector2,c: Vector2) -> void:
	var lo := Vector2i(a.min(b).min(c).floor()).max(Vector2i.ZERO)
	var hi := Vector2i(a.max(b).max(c).ceil()).min(SIZE)
	for y in range(lo.y,hi.y):
		for x in range(lo.x,hi.x):
			if Geometry2D.point_is_inside_triangle(Vector2(x+.5,y+.5),a,b,c):
				atlas.set_pixel(x,y,Color.BLACK)
