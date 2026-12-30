// The same projection is used for the road, the sky and the low-resolution
// reflected pass. Only the height of the objects changes in the reflection.
export const vertex = `#version 300 es
precision highp float;
layout(location=0) in vec3 p;
layout(location=1) in vec3 rgb;
layout(location=2) in vec3 surface;
uniform vec4 camera;   // x, eye height, distance, reflection
uniform vec4 view;     // focal x, focal y, horizon, rotation
uniform vec4 model;    // x, z, direction, unused
uniform vec4 bend;
uniform highp sampler2D pathTex;
out float lanes;
out vec3 col;
out vec2 uv;
out vec3 world;
flat out int mat;
void main(){
  mat=int(surface.z+0.5);
  col=rgb; uv=surface.xy;lanes=3.;
  if(mat==9){
    gl_Position=vec4(p.xy,1.,1.);
    world=vec3(0.);
    return;
  }
  float x=p.x*model.z+model.x, z=p.z*model.z+model.y;
  float s=camera.z+z;
  float sampleZ=clamp(z+28.,1.,509.);
  int idx=int(sampleZ);
  vec4 p0=texelFetch(pathTex,ivec2(idx,0),0);
  vec4 p1=texelFetch(pathTex,ivec2(idx+1,0),0);
  vec4 road=mix(p0,p1,fract(sampleZ));
  vec2 tangent=(p1.xz-p0.xz);
  float a=road.x+x*tangent.y-camera.x;
  float b=p.y*camera.w-camera.y+road.y;
  world=vec3(x,z,s);lanes=road.w;
  z=road.z-x*tangent.x;
  if(z<.1&&world.y>20.)z=-1.;
  vec2 plane=mat2(cos(view.w),sin(view.w),-sin(view.w),cos(view.w))*vec2(a,b);
  gl_Position=vec4(plane*view.xy+vec2(0.,view.z*z),z*1.0005-.24,z);
}`;

export const fragment = `#version 300 es
precision highp float;
in vec3 col;
in float lanes;
in vec2 uv;
in vec3 world;
flat in int mat;
uniform sampler2D sky,trees,signs,mirrorTex,noiseTex,fleetTex;
uniform vec4 view,camera,bend;
uniform vec2 resolution;
out vec4 frag;
float sq(float x){return x*x;}
float stripe(float s,float r){float w=clamp(fwidth(s)*.6,.002,.5);return 1.-smoothstep(r-w,r+w,abs(s));}
void main(){
  vec2 screen=gl_FragCoord.xy/resolution;
  if(mat==9){
    vec2 ray=(2.*screen-vec2(1.,1.+view.z))/view.xy;
    ray=mat2(cos(view.w),-sin(view.w),sin(view.w),cos(view.w))*ray;
    vec2 st=vec2(.36+(ray.x+bend.y*.31)*.31,.94-(ray.y+bend.w)*camera.w*.95);
    st.x=1.-abs(mod(st.x,2.)-1.);
    frag=vec4(texture(sky,st).rgb,1.);
    return;
  }
  float z=max(0.,world.y);
  float x=world.x;
  float s=world.z;
  float fog=smoothstep(0.,430.,z);
  vec3 mist=vec3(.65,.67,.70);
  float alpha=1.;
  vec3 c=col;
  if(mat==1){
    vec4 t=texture(trees,uv);
    if(t.a<.45)discard;
    c*=t.rgb*vec3(.91,.97,1.07)+vec3(.01,.025,.046);
  }else if(mat==2){
    c=texture(signs,uv).rgb;
  }else if(mat==3){
    vec2 q=vec2(x,s);
    vec3 grit=texture(noiseTex,q*vec2(.86,.58)).rgb-.5;
    vec3 ripple=texture(noiseTex,q*vec2(.11,.27)).rgb-.5;
    vec3 pools=texture(noiseTex,q*vec2(.025,.04)).rgb-.5;
    float shift=grit.g*.13+ripple.r*.068+pools.g*.031;
    float lane=x>7.?14.-x:x;
    float tracks=smoothstep(.65,.92,abs(mod(lane+1.825,3.65)-1.825));
    float rain=smoothstep(-.21,.17,pools.y*.74+pools.x*.5+ripple.y*.32+.07-.042*tracks);
    vec2 delta=vec2(.075*shift,shift*1.9+grit.b*.029)*min(1.,24./max(z,1.));
    vec3 image=texture(mirrorTex,screen+delta).rgb;
    image=mix(image,texture(mirrorTex,screen-delta*.43).rgb,.34);
    float gloss=clamp(.17+.32*rain+.14*smoothstep(1.,16.,z)-.07*tracks,.12,.68);
    vec3 tar=vec3(.102,.118,.141)+.094*grit.r+.045*ripple.b+.043*pools.r+.018*tracks;
    c=tar*(1.-.6*gloss)+image*gloss;
    float dash=1.-smoothstep(1.,1.12,abs(mod(s+2.,9.)-4.5));
    float leftEdge=5.475-3.65*(x>7.?3.:round(lanes));
    float line=max(stripe(lane-5.475,.078),stripe(lane-leftEdge,.078));
    float laneStripe=stripe(mod(lane,3.65)-1.825,.072)*step(leftEdge+.5,lane)*step(lane,5.);
    line=max(line,laneStripe*dash);
    c=mix(c,vec3(.84,.86,.86)+grit.r*.24+image*.08,line*.92);
    float stud=stripe(mod(s+3.,18.)-9.,.072);
    c+=stud*(laneStripe*vec3(.83,.87,.93)+stripe(lane-5.72,.085)*vec3(1.,.58,.08)+stripe(lane-leftEdge+.19,.08)*vec3(.85,.11,.06));
    c*=1.-.36*smoothstep(5.55,6.6,lane)-.25*smoothstep(-leftEdge+.4,-leftEdge+3.,-lane);
    fog=smoothstep(40.,405.,z);
  }else if(mat==4){
    vec2 q=vec2(x,s);
    c=vec3(.18,.216,.124)+texture(noiseTex,q*.065).rgb*.06;
    c*=(.61+.39*texture(noiseTex,q*.45).x+.31*texture(noiseTex,q*.013).x);
  }else if(mat==10){
    vec4 photo=texture(fleetTex,uv);
    if(photo.a<.53)discard;
    c=mix(photo.rgb,col,.15)*vec3(.93,.96,1.02);
  }else if(mat==5){
    alpha=.8*(1.-smoothstep(.48,1.,length((uv-.5)*2.)));
    c=vec3(.018,.019,.028);
  }else if(mat>5){
    float d=length((uv-.5)*2.);
    if(d>=1.)discard;
    if(mat==8){ alpha=.18*sq(1.-d); c=vec3(.81,.86,.91); }
    else {
      alpha=.56*sq(1.-d)+.44*(1.-smoothstep(.02,.17,d));
      c=col;
    }
  }
  if(mat<5&&mat!=2)c*=1.-bend.z*.45;
  if(mat>=5&&mat!=10)alpha*=1.-fog;
  frag=vec4(mix(c,mist,fog),alpha);
}`;
