shader_type spatial;
render_mode specular_schlick_ggx;
uniform sampler2D atlas : source_color, filter_linear_mipmap;
uniform float flash = 0.;
uniform float rage = 0.;
uniform float steel = 0.;
void fragment(){
	vec3 base = texture(atlas, UV).rgb;
	float edge = pow(1.-max(dot(NORMAL, VIEW),0.),3.);
	ALBEDO = base;
	METALLIC = steel;
	ROUGHNESS = .77 - steel*.55;
	EMISSION = vec3(1.,.64,.26)*(edge*.37+flash)+vec3(1.,.08,.008)*rage*(edge+.08);
}
