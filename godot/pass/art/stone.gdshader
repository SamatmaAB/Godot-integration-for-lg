shader_type spatial;
uniform sampler2D atlas : source_color, filter_linear_mipmap;
uniform sampler2D deck : filter_linear, repeat_disable;
uniform bool floor_surface;
uniform float clock;
varying vec3 world;
void vertex(){
	world=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
}
void fragment(){
	vec3 c=texture(atlas,UV).rgb;
	float distance_fog=smoothstep(10.,36.,length(VERTEX));
	ROUGHNESS=.88;
	METALLIC=.015;
	if(floor_surface){
		vec2 light=texture(deck,world.xz/vec2(80.,10.)+.5).rg;
		c*=mix(vec3(.48,.56,.76),vec3(.93,.90,.85),light.r);
		EMISSION=vec3(1.,.4,.085)*light.g*(.21+.03*sin(clock*8.+world.x));
	}else{
		c*=mix(vec3(.43,.48,.66),vec3(1.),smoothstep(-.3,3.7,world.y));
		EMISSION=vec3(.25,.34,.55)*distance_fog;
	}
	ALBEDO=c*(1.-distance_fog*.78);
}
