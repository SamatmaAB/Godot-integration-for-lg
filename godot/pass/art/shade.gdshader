shader_type spatial;
render_mode unshaded, depth_draw_never, cull_disabled;
void fragment(){
	ALBEDO=vec3(.028,.017,.045);
	ALPHA=.72*(1.-smoothstep(.05,.5,distance(UV,vec2(.5))));
}
