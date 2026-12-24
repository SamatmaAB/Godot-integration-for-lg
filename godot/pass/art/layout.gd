extends RefCounted

# Coordinates in metres. Sections are authored against Terrain's navigation mesh.
var groups := {}
const LIGHTS := [-32,-24,-16,-8,0,8,16,24,32]

func place(asset: String, x: float, y: float, z: float, scale := Vector3.ONE, turn := 0.0):
	if not groups.has(asset):
		groups[asset] = []
	groups[asset].append(Transform3D(Basis(Vector3.UP,turn).scaled_local(scale),Vector3(x,y,z)))


func _init():
	for x in range(-37,36,4):
		if x < 13:
			place("floor_tile_large",x,-.05,1.99)
			place("floor_tile_large_rocks" if x in [-33,-21,-9,7] else "floor_tile_large",x,-.05,-2)
			place("barrier",x,0,-3.83)
		else:
			place("floor_wood_large",x,-.045,0,Vector3(1,1,1.16))
			place("barrier",x,0,-2.3,Vector3(1,.78,1))
		var edge := 3.0 if x < 13 else 1.23
		for i in [-1,1]:
			place("floor_foundation_front_and_back",x+i,-2.05,edge)
			if x < 13:
				place("floor_foundation_front_and_back",x+i,-2.05,1)
			place("floor_foundation_front_and_back",x+i,-2.05,-edge)
		if x < 13:
			place("wall_archedwindow_open" if x in [-29,-13,-9,3,7] else "wall_arched",x,0,-5.5)
			if x in [-37,-33,-17,-13,-9,-5,-1,3]:
				place("wall_broken" if x in [-33,-9,3] else "wall_cracked",x,4,-5.5)
	for x in LIGHTS:
		var bridge: bool = x >= 16
		var z := -2.67 if bridge else -4.22
		place("pillar_decorated",x,0,z,Vector3(.76,.61 if bridge else 1.34,.8))
		place("torch_mounted",x,1.43,z+.56)
		if not bridge:
			place("banner_patternB_blue" if x < -16 else "banner_patternA_red",x,1.9,z+.38,Vector3(.8,.87,.8))
		else:
			place("column",x,0,2.31,Vector3(.85,.52,.85))
			place("pillar_decorated",x,-10,-2.31,Vector3(1.35,2.5,1.35))
	# Watchtowers recede into mountain haze past the bridge.
	for x in [-43,-25,1,16,32,43]:
		for y in range(-10,9,4):
			place("wall_pillar",x,y,-18,Vector3(1.8,1,1))
		place("wall_broken",x,10,-18,Vector3(1.8,1,1))
	for x in [-35,-20,-10,5,10]:
		place("barrel_large_decorated",x,0,-2.98,Vector3.ONE*.86)
		place("barrel_small_stack",x+1,0,-3.05,Vector3.ONE*.68)
		place("rubble_half",x+.4,0,3.51,Vector3.ONE*.55)
	place("box_large",-17,0,0,Vector3(1.09,.85,1.09))
	place("crates_stacked",-34,0,-2.82)
	place("crates_stacked",-4.5,0,-2.92)
	place("sword_shield_gold",1,1,-3.23)
	place("chest_gold",1,0,-2.78)
	for x in [0,2]:
		place("candle_triple",x,0,-2.5)
