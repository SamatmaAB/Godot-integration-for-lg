shader_type sky;
uniform sampler2D mountains : source_color, filter_linear;
void sky(){
	float u=atan(EYEDIR.x,-EYEDIR.z)/PI;
	float v=clamp(.42-asin(clamp(EYEDIR.y,-1.,1.))*.62,.002,.998);
	COLOR=texture(mountains,vec2(abs(u),v)).rgb;
}
