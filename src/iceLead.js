import * as T from 'three'
import {strike,breakup,dive,surface} from './fishingMotion.js'
import {icePieces} from './icePieces.js'

const turbulence=`
float hash(vec2 a){
  vec3 p=fract(a.xyx*vec3(.1031,.1030,.0973));
  p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);
}
float noise(vec2 p){
  vec2 i=floor(p),u=fract(p);
  u=u*u*(3.-2.*u);
  return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);
}`
const fragment=`
uniform sampler2D cracks,mask,skyMap,submerged;
uniform float t,night,sunset,calm;
uniform vec4 crop;
uniform mat4 viewMatrixIce;
varying vec2 plane;
varying vec2 screen;
${turbulence}
float crest(vec2 p,float age,vec2 centre,float speed){
  float r=length(p-centre);
  float dist=r-speed*age;
  return (sin(dist*18.+1.)+.63*sin(dist*9.))*exp(-dist*dist*4.-max(age,0.)*.87)*smoothstep(0.,.12,age);
}
float wave(vec2 p){
  vec2 q=p*vec2(2.4,4.2);
  float agitated=1.-.69*smoothstep(3.4,7.,t);
  return agitated*(.078*noise(q+vec2(.22*t,1.13*t))+.027*noise(q*2.2-vec2(t*.8,t))+.007*noise(q*4.2+vec2(t,t*1.5)))
    +.042*crest(p,t-${dive},vec2(-.15,0),1.72)
    +.039*crest(p,t-${surface},vec2(.0,.78),1.48)
    +.04*crest(p,t-4.35,vec2(.0,1.54),1.24)
    +.037*crest(p,t-5.64,vec2(.16,.98),1.43);
}
void main(){
  vec2 p=plane;
  float radius=length(p);
  vec4 crack=texture2D(cracks,p/11.+.5);
  float cut=smoothstep(${strike.toFixed(2)},1.32,t);
  float fade=1.-smoothstep(7.82,10.46,t);
  float cracking=min(length(p-vec2(.0,.56)),length(p+vec2(.0,.64))+.17);
  crack.a*=fade*(1.-smoothstep(cut*5.1,cut*5.1+.5,cracking))*smoothstep(1.,1.048,t);
  float open=smoothstep(${breakup},1.552,t);
  float n=noise(p*4.22),grain=noise(p*29.);
  vec2 uv=p/5.+.5;
  float cap=texture2D(mask,uv).a;
  if(cap<.024||open<.002||radius>2.36){
    if(crack.a<.006)discard;
    gl_FragColor=vec4(crack.rgb*(1.-night*.49),crack.a);
    #include <colorspace_fragment>
    return;
  }
  float h=wave(p);
  vec2 slope=vec2(h-wave(p+vec2(.032,0)),h-wave(p+vec2(0,.033)));
  vec3 norm=mat3(viewMatrixIce)*normalize(vec3(slope.x,.072,slope.y));
  float fresnel=pow(clamp(1.-dot(norm,normalize(vec3(0.,.236,1.))),0.,1.),4.);
  float gleam=pow(max(0.,dot(norm,normalize(vec3(-.17,.78,-.31)))),109.);
  vec2 reflection=vec2(screen.x,1.-screen.y)*crop.xy+crop.zw;
  reflection=vec2(reflection.x,2.-reflection.y*(630./387.));
  vec3 sky=texture2D(skyMap,clamp(reflection+vec2(.092*norm.x,.61*norm.z-h),.018,.98),.45).rgb;
  vec3 deep=vec3(.004,.061,.113)+vec3(.008,.068,.089)*n;
  vec3 water=mix(deep,sky*sky*vec3(.63,.86,1.),.065+.56*fresnel);
  water+=vec3(1.,.99,.94)*gleam*.85;
  // Look through the ripples at the moving submerged part of the actual
  // mesh. The shallowest intersections leave foam along the waterline.
  vec2 bend=slope*(1.75+.85*n);
  vec3 body=texture2D(submerged,.5+(p+bend)/5.).rgb*(1.-smoothstep(6.,6.42,t));
  float below=body.r;
  float contact=smoothstep(.74,.98,below);
  vec3 scattered=vec3(.038,.236,.373)+body.g*vec3(.28,.36,.41);
  water=mix(water,scattered,below*(1.-.79*fresnel));
  water*=1.-.62*contact;
  // Whitewater trails behind the moving front instead of filling the lake.
  float a=t-${dive},b=t-${surface};
  float froth=(.37+abs(crest(p,a,vec2(-.15,0),1.72)))*exp(-max(0.,a)*1.74)*smoothstep(-.08,.12,a);
  froth+=(.36+abs(crest(p,b,vec2(.0,.7),1.43)))*exp(-max(0.,b)*1.38)*smoothstep(-.09,.14,b);
  froth+=.46*abs(crest(p,t-4.35,vec2(-.23,1.22),1.45))+.37*abs(crest(p,t-5.53,vec2(.0,1.04),1.35));
  float rim=1.-texture2D(mask,uv*1.114-.057+.011*(grain-.5)).a;
  float bubbles=smoothstep(.48,.86,noise(p*26.+vec2(h*6.,t*2.)));
  float churn=smoothstep(1.49,1.72,t)*(1.-smoothstep(1.91,2.68,t))*(1.-smoothstep(.4,1.38,radius));
  float wake=smoothstep(.18,.86,bubbles)*below*(smoothstep(2.34,2.86,t)-smoothstep(3.21,3.83,t));
  wake+=contact*(.37+1.23*bubbles)*smoothstep(.25,.6,n+.26*grain);
  water=mix(water,vec3(.713,.915,.976),clamp(((froth+.59*churn)*(.38+bubbles*2.13)+rim*(.16+bubbles*.46)+.55*wake)*(1.-.62*calm),0.,.94));
  vec3 edge=mix(vec3(.16,.476,.687),vec3(.75,.92,1.),.58*grain+.42*n);
  vec3 col=mix(water,edge,rim*.39);
  col*=mix(vec3(1),vec3(1.,.75,.64),sunset*.61)*mix(vec3(1),vec3(.215,.367,.56),night);
  float alpha=open*fade*cap;
  gl_FragColor=vec4(mix(crack.rgb*(1.-night*.53),col,alpha),alpha+crack.a*(1.-alpha));
  #include <colorspace_fragment>
}`

// Short irregular fans from the chest, haunches and each paw. Gravity
// curves their tips down before the much smaller spray finishes falling.
function whitewater(parent,uniforms){
  const g=new T.PlaneGeometry(1,1,196,15)
  const fans=[]
  for(const [x,z,born,life,power,radius,angle] of [
    [.02,.48,1.475,.694,1.01,.445,.17],[-.098,-.49,1.63,.795,1.47,.443,2.28],
    [.12,-.14,1.84,.732,.79,.554,4.61],[.02,.54,2.992,.598,.84,.325,3.61],
    [-.26,1.19,3.883,.39,.37,.119,2.25],[.31,1.25,4.114,.35,.29,.13,4.14],
    [-.14,.385,5.391,.55,.645,.345,.54]]){
    const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
      uniforms:{...uniforms,origin:{value:new T.Vector4(x,z,born,life)},shape:{value:new T.Vector3(power,radius,angle)}},
      vertexShader:`
      varying vec4 v;
      varying vec3 world;
      uniform float t;
      uniform vec3 shape;
      uniform vec4 origin;
      void main(){
        float u=clamp((t-origin.z)/origin.w,0.,1.);
        float a=uv.x*6.2831853,h=uv.y,b=a+shape.z;
        float peak=.505+.17*sin(5.*b+u)+.14*cos(9.*a-2.*u)+.089*sin(17.*b+u)+.062*cos(35.*a-.6)+.055*sin(63.*b);
        float lift=max(.036,peak*shape.x),speed=.7+.46*sin(3.*b)+.21*cos(11.*a);
        float r=shape.y+u*(.208+h*.287+lift*(.39+h*h*.64)*speed)+.063*cos(b*3.+h);
        float crest=4.*u*(1.-u);
        vec3 p=vec3(cos(a)*r,lift*crest*h*(1.08-.334*h),sin(a)*r);
        p.y*=.91+.125*sin(14.*a-3.*h+u)+.053*cos(53.*b+4.*h);
        p.xz+=.051*h*vec2(sin(a*22.+h*4.),cos(b*19.+h*3.));
        p.xz+=origin.xy;
        p.x+=.114*sin(2.*b)*u;
        p.z+=.28*u*u*h;
        v=vec4(peak,h,crest,u);
        world=p;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
      fragmentShader:`
      varying vec4 v;
      varying vec3 world;
      uniform float night,sunset;
      ${turbulence}
      void main(){
        vec2 pos=world.xz*9.+world.y*vec2(2.8,-3.)-v.w;
        float lace=noise(pos*2.35)+.62*noise(pos*6.6);
        float holes=v.y*(.67+v.w*.59)+.32*v.w-lace-.35*v.x;
        if(holes>.23)discard;
        vec3 n=normalize(cross(dFdx(world),dFdy(world)));
        float edge=pow(1.-abs(n.y),3.);
        float froth=.61*smoothstep(.43,.94,v.y)+.31*edge+.47*lace+.41*smoothstep(-.05,.19,holes);
        vec3 c=mix(vec3(.029,.205,.34),vec3(.87,.973,1.),clamp(froth*.83,0.,1.));
        c*=mix(vec3(1),vec3(1.,.76,.575),sunset)*mix(vec3(1),vec3(.24,.4,.71),night);
        float alpha=v.z*(.175+.403*froth)*smoothstep(.14,.444,v.x+.11*(1.-v.y))*(1.-smoothstep(-.12,.23,holes));
        gl_FragColor=vec4(c,alpha);
        #include <colorspace_fragment>
      }`
    })
    const mesh=new T.Mesh(g,mat)
    mesh.frustumCulled=false;mesh.renderOrder=4;parent.add(mesh)
    fans.push({mesh,born,end:born+life})
  }
  return (t,quiet)=>{for(const f of fans)f.mesh.visible=!quiet&&t>f.born&&t<f.end}
}
// Project the portion below the surface into the five-metre patch. A
// shallow camera ray refracts toward vertical in water. Light attenuates
// with depth. Only a small local buffer is needed, even on a 4K display.
function underwater(parent,bear,uniforms){
  const target=new T.WebGLRenderTarget(384,384)
  uniforms.submerged={value:target.texture}
  const scene=new T.Scene(),eye=new T.Camera(),ray=new T.Vector3()
  const model=new T.Mesh(bear.root.children[0].geometry,new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:{ray:{value:ray}},
    vertexShader:`
      uniform vec3 ray;varying float depth,shade;
      void main(){
        vec3 p=(modelMatrix*vec4(position,1.)).xyz;
        vec3 n=normalize(mat3(modelMatrix)*normal);
        depth=-p.y;
        shade=.46+.47*dot(n,normalize(ray+vec3(-.24,1.,0.)));
        gl_Position=vec4((p.xz+ray.xz*depth)*.4,depth*.32-.7,1.);
      }`,
    fragmentShader:`
      varying float depth,shade;
      void main(){
        if(depth<0.)discard;
        gl_FragColor=vec4(exp(-depth*1.29),shade,0.,1.);
      }`
  }))
  model.matrixAutoUpdate=false;model.frustumCulled=false;scene.add(model)
  function draw(renderer,camera,t){
    if(t<breakup||t>=6.42)return
    parent.updateWorldMatrix(true,false)
    bear.root.updateWorldMatrix(true,false)
    model.matrix.copy(parent.matrixWorld).invert()
    ray.copy(camera.position).applyMatrix4(model.matrix)
    ray.y=0;ray.normalize().multiplyScalar(.86)
    model.matrix.multiply(bear.root.matrixWorld)
    model.matrixWorldNeedsUpdate=true
    const previous=renderer.getRenderTarget()
    renderer.setRenderTarget(target)
    renderer.clear();renderer.render(scene,eye)
    renderer.setRenderTarget(previous)
  }
  return {draw,prepare(renderer){
    renderer.initRenderTarget(target)
    renderer.initTexture(uniforms.cracks.value)
    renderer.initTexture(uniforms.mask.value)
    return renderer.compileAsync(scene,eye)
  }}
}
export function waterline(parent,bear,environment){
  const depth=new T.Mesh(new T.PlaneGeometry(34,34).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({colorWrite:false,depthWrite:true}))
  depth.position.y=-.023;depth.renderOrder=-20;parent.add(depth)
  const uniforms={t:{value:0},night:{value:0},sunset:{value:0},calm:{value:0},viewMatrixIce:{value:parent.matrixWorld},...environment}
  const under=underwater(parent,bear,uniforms)
  const pieces=icePieces(parent,uniforms)
  const plume=whitewater(parent,uniforms)
  const mat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
    vertexShader:`varying vec2 plane;
      varying vec2 screen;
      void main(){
        plane=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        screen=(gl_Position.xy/gl_Position.w)*.5+.5;
      }`,fragmentShader:fragment})
  const lead=new T.Mesh(new T.PlaneGeometry(11,11).rotateX(-Math.PI/2),mat)
  lead.position.y=.004;lead.renderOrder=2;parent.add(lead)
  function update(t,night,sunset,quiet){
    uniforms.t.value=t;uniforms.night.value=night;uniforms.sunset.value=sunset
    uniforms.calm.value=quiet?1:0
    plume(t,quiet)
    depth.visible=t>breakup&&t<6.59
    lead.visible=t>=strike&&t<10.46
    pieces.visible=t>=breakup&&t<10.46
  }
  return {update,...under}
}
