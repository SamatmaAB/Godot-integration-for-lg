shader_type spatial;
render_mode unshaded, blend_add, cull_disabled, depth_draw_never;
uniform float clock;
varying float strength;
void vertex(){
	float id=float(INSTANCE_ID);
	float phase=fract(clock*(.09+.07*fract(id*.33))+id*.137);
	VERTEX+=vec3(phase*2.+.4*sin(phase*9.+id),phase*4.5,.3*sin(phase*12.));
	strength=sin(phase*3.14159);
}
void fragment(){
	ALBEDO=vec3(1.,.67,.23);
	ALPHA=strength*(1.-smoothstep(.13,.5,distance(UV,vec2(.5))));
}
