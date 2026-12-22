import * as T from 'three'
import {ease,release,bite,swallowed} from './fishingMotion.js'

// A single skinned mesh. +X runs along the lateral line toward the fork.
// Fins, eyes, scales and gill plates share the same travelling flexion wave.
function troutGeometry(){
  const points=[],indices=[],uv=[],parts=[]
  function grid(nx,ny,part,sample){
    const base=points.length/3
    for(let i=0;i<=nx;i++)for(let j=0;j<=ny;j++){
      const u=i/nx,v=j/ny
      const [x,y,z,s=u,t=v]=sample(u,v)
      points.push(x,y,z);uv.push(s,t);parts.push(part)
      const k=base+i*(ny+1)+j
      if(i*j)indices.push(k-ny-2,k-ny-1,k,k-ny-2,k,k-1)
    }
  }
  const body=new T.CatmullRomCurve3([
    [-.351,.002,-.006],[-.334,.022,.003],[-.307,.043,.009],[-.27,.063,.01],
    [-.21,.078,.009],[-.116,.084,.007],[.035,.077,.004],[.139,.057,0],
    [.208,.034,-.004],[.265,.022,-.006],[.303,.027,-.004],[.315,.002,-.006]
  ].map(a=>new T.Vector3(...a)))
  grid(86,42,0,(u,v)=>{
    const p=body.getPoint(u),theta=v*2*Math.PI,c=Math.cos(theta)
    return [p.x,p.z+p.y*c,p.y*.647*Math.sin(theta),p.x,c]
  })
  // Fin rays fan from the narrow caudal peduncle; a concave trailing
  // edge stays recognisable even when the fish is seen nearly edge-on.
  grid(29,35,1,(u,v)=>{
    const y=v*2-1
    return [.267+u*(.092+.064*Math.pow(Math.abs(y),1.6)),y*(.019+.075*u)-.006,.007*Math.sin(y*3.1)*u,u,v]
  })
  function fan(x,y,w,h,side,z,kind=1){
    grid(24,12,kind,(u,v)=>{
      const f=Math.sin((.045+.94*u)*Math.PI)**.67
      return [x+w*(u+.29*v),y+h*f*v,z*side+side*v*f*.026,v,u]
    })
  }
  fan(-.126,.071,.146,.066,0,0)
  fan(.166,.024,.057,.021,0,0)
  fan(.096,-.054,.097,-.043,0,0,2)
  for(const side of [-1,1]){
    fan(-.214,-.017,.109,-.048,side,.045,2)
    fan(-.051,-.062,.085,-.045,side,.021,2)
    grid(30,10,3,(u,v)=>{
      const a=u*2*Math.PI,r=.018*v
      return [-.292+r*Math.sin(a),.022+r*Math.cos(a),side*(.037+.005*(1-v*v)+.005*v*Math.sin(a)),v,u]
    })
    grid(24,3,4,(u,v)=>{
      const theta=(.135+.79*u)*Math.PI
      return [-.255+.043*Math.sin(theta)+v*.004,.01+.066*Math.cos(theta),side*.051*Math.sin(theta),u,v]
    })
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setAttribute('part',new T.Float32BufferAttribute(parts,1))
  geo.setIndex(indices);geo.computeVertexNormals()
  return geo
}
const vertex=`
attribute float part;
uniform float beat,clock;
uniform mat4 motion;
uniform float gape,gripped,feeding;
varying vec3 N,V;
varying vec4 pattern;
varying float swallow;
void main(){
  vec3 p=position;
  float u=smoothstep(-.008,.415,p.x);
  float phase=clock*19.-p.x*8.;
  float sway=sin(phase)*beat;
  p.z+=u*.142*sway;
  p.y+=u*(.097*beat*cos(phase+.62)-.052)-.022*smoothstep(.05,.34,abs(p.x));
  p.x-=u*.028*beat*beat;
  // Twist the flexible tail about the spine on the way in. A thin caudal
  // fin would otherwise be seen perfectly edge-on in portrait framing.
  float roll=feeding*smoothstep(.04,.34,p.x)*(.42+.25*sin(19.*clock));
  p.yz=mat2(cos(roll),sin(roll),-sin(roll),cos(roll))*p.yz;
  // Resolve contact in skull space, first across the teeth, then along
  // the tongue. The gill plate passes the corner BEFORE the tail folds.
  vec3 q=(motion*vec4(p,1.)).xyz;
  float beside=1.-smoothstep(.048,.182,abs(q.x));
  float entry=1.-smoothstep(1.685,1.884,q.z);
  float contact=gripped*beside+feeding*entry;
  float depth=clamp(q.z-1.396,.061,.268);
  float lower=.747-tan(gape)*depth*1.042;
  float upper=.758+.015*(1.-smoothstep(.07,.17,depth));
  float middle=(lower+upper)*.5;
  float thickness=min(1.,(upper-lower-.005)/.164);
  float height=clamp(position.y-.004,-.079,.079);
  q.y=mix(q.y,middle+height*thickness,contact);
  q.x=mix(q.x,(motion*vec4(position,1.)).x*.88+sin(roll)*height*.59*motion[0].z,feeding*entry);
  vec4 eye=modelViewMatrix*vec4(q,1.);
  V=-eye.xyz;
  N=normalMatrix*mat3(motion)*normalize(normal+vec3(-normal.z*u*.58*sway,0.,0.));
  swallow=1.-.56*gripped*beside-.78*feeding*(1.-smoothstep(1.54,1.81,q.z));
  pattern=vec4(uv,part,p.z);
  gl_Position=projectionMatrix*eye;
}`
const fragment=`
varying vec3 N,V;
varying vec4 pattern;
varying float swallow;
uniform float night,sunset;
float hash(vec2 a){vec3 p=fract(a.xyx*vec3(.1331,.1109,.173));p+=dot(p,p.yzx+23.33);return fract((p.x+p.y)*p.z);}
void main(){
  vec3 view=normalize(V),n=normalize(N);
  if(dot(view,n)<0.)n=-n;
  float x=pattern.x,y=pattern.y,kind=pattern.z;
  vec3 c;float spec=.0;
  if(kind<.5){
    vec3 back=vec3(.012,.059,.086),silver=vec3(.367,.57,.642);
    c=mix(silver,back,smoothstep(-.12,.72,y));
    c=mix(c,vec3(.011,.035,.054),smoothstep(.74,.99,y));
    c=mix(c,vec3(.795,.784,.698),1.-smoothstep(-.91,-.41,y));
    float opal=.5+.5*sin(5.*x+2.1*y+4.*dot(n,view));
    c+=vec3(.063,.033,.033)*opal+vec3(.268,.016,.006)*exp(-22.*(y+.18)*(y+.18));
    c+=vec3(.014,.062,.086)*(1.-opal);
    vec2 grid=vec2(x*92.,y*5.85);
    grid.x+=mod(floor(grid.y),2.)*.5;
    vec2 q=fract(grid)-.5;
    float rnd=hash(floor(grid));
    float detail=1.-smoothstep(.33,1.,fwidth(grid.x));
    float flake=smoothstep(.23,.47,length(q))*(.66-q.x)*detail;
    float scales=smoothstep(-.244,-.19,x)*(1.-smoothstep(.23,.29,x));
    c*=1.+scales*((rnd-.5)*.23-.19*flake);
    float spot=1.-smoothstep(.13,.283,length(q));
    c+=scales*spot*step(.71,rnd)*smoothstep(-.17,.19,y)*vec3(.42,.421,.335);
    c+=vec3(.373,.324,.283)*exp(-640.*pow(abs(y+.037+.04*sin(11.*x)),2.))*scales;
    if(x<-.222){
      float plate=length(vec2((x+.282)*14.,y*.71));
      c=mix(c,vec3(.07,.19,.24),.49*smoothstep(.0,.82,y));
      c+=vec3(.24,.127,.084)*exp(-42.*pow(abs(plate-.81),2.));
      c*=1.-.83*(1.-smoothstep(.015,.08,abs(y+.15+.044*sin(119.*x))))*(1.-smoothstep(-.319,-.273,x));
    }
    vec3 H=normalize(view+normalize(vec3(-.5,1.,.43)));
    spec=pow(max(0.,dot(n,H)),47.)*(.67+flake)+.15*pow(max(0.,n.y),10.);
    spec+=.16*pow(1.-max(0.,dot(n,view)),3.);
    c*=.64+.32*max(0.,n.y);
  }else if(kind<2.5){
    float fibre=.5+.5*cos(6.2831853*y*15.);
    c=mix(vec3(.027,.083,.126),vec3(.174,.335,.431),x);
    c=mix(c,vec3(.58,.211,.092),kind>1.5?.76:.25*smoothstep(.12,.56,abs(y-.5)));
    c*=.78+.32*fibre;
    c+=vec3(.42,.46,.438)*smoothstep(.935,1.,x);
  }else if(kind<3.5){
    c=mix(vec3(.002,.009,.013),vec3(.86,.608,.247),smoothstep(.49,.62,x));
    c=mix(c,vec3(.055,.106,.12),smoothstep(.828,.92,x));
    spec=1.26*(1.-smoothstep(.13,.28,length(vec2(sin(y*6.283),cos(y*6.283))*x-vec2(-.17,.27))));
  }else c=mix(vec3(.07,.114,.13),vec3(.78,.86,.8),y);
  #ifdef THROUGH_GLASS
    // Keep the dark arctic-char dorsal line against sunlit fur. The lake
    // already supplies the haze and the reflection on the glass.
    if(kind<.5){
      float dorsal=smoothstep(-.145,.66,y);
      c*=mix(vec3(.83,.876,.92),vec3(.22,.43,.62),dorsal);
      c+=vec3(.214,.036,.014)*exp(-28.*(y+.27)*(y+.27));
      spec*=.63-.44*dorsal;
    }else if(kind<2.5){
      c*=kind<1.5?vec3(.38,.47,.58):vec3(.88,.72,.75);
    }
  #endif
  c=(c+spec*vec3(.91,.987,1.))*mix(vec3(1.),vec3(1.04,.81,.71),sunset)*mix(vec3(1.),vec3(.36,.51,.68),night);
  c*=swallow;
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
}`
export function charMesh(matrix,geometry){
  const u={clock:{value:0},beat:{value:0},motion:{value:matrix},night:{value:0},sunset:{value:0},
    gape:{value:0},gripped:{value:0},feeding:{value:0}}
  const fish=new T.Mesh(geometry||troutGeometry(),new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide,uniforms:u}))
  fish.visible=false;fish.frustumCulled=false
  return fish
}
export function arcticChar(bear){
  const rig=new T.Object3D()
  const fish=charMesh(rig.matrix),u=fish.material.uniforms
  bear.face.add(fish)
  return (act,side,quiet,night,sunset)=>{
    fish.visible=!!act?.held
    if(!fish.visible)return
    const {t,toss,tilt,feed}=act
    const time=Math.max(0,Math.min(1,(t-release)/(bite-release)))
    const arc=4*time*(1-time)*(quiet?.185:.364)
    const turn=ease(t,release+.089,bite-.092)
    const beat=(quiet?.07:1)*(.13+.64*Math.sin(t*2.7)**6+.19*Math.sin(t*5.1)**4)*(1-ease(t,8.26,swallowed))
    u.beat.value=beat;u.clock.value=t;u.night.value=night;u.sunset.value=sunset
    u.gape.value=act.jaw
    u.gripped.value=1-ease(time,0,.16)
    u.feeding.value=ease(time,.58,.807)
    rig.scale.x=side
    const across=side*(.215*Math.abs(Math.sin(act.yaw+act.look))+.047)
    const roll=side*(-.122+.069*Math.cos(t*4)+.117*beat*Math.sin(t*16))
    rig.rotation.set((.08+.119*Math.sin(t*4))*(1-turn),
      -across*(1-turn)-side*Math.PI*.5*turn,roll*(1-turn)+.155*side*turn,'YXZ')
    // Tip forward before turning, then track the entire fish into the
    // throat. No cut plane across the visible body or abrupt change of size.
    const flick=1-(1-Math.min(time/.32,1))**2
    rig.position.set(-side*.012*(1-turn),.686+arc*Math.cos(tilt)*ease(time,.061,.42)-.028*toss,
      1.632+.263*flick+arc*Math.sin(tilt)+.165*arc-1.06*feed)
    rig.updateMatrix()
  }
}
