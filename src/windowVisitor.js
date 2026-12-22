import * as T from 'three'
import {floe,floeVisit,seatYaw,visitPose} from './floe.js'
import {seatedBear} from './visitorModel.js'
import {sensor} from './optics.js'
import {creel} from './supper.js'

const {x,y,unit,top,water,viewWidth,viewHeight}=floe
const radians=Math.PI/180
const angle=d=>Math.atan2(Math.sin(d),Math.cos(d))

// One transparent, local render target on the existing room renderer. Its
// colour is sampled in lake coordinates before snow, glare and window glass.
export function windowVisitor(renderer,opt){
  const scene=new T.Scene(),motion=floeVisit()
  const camera=new T.OrthographicCamera(-viewWidth/2,viewWidth/2,top,top-viewHeight,.1,30)
  camera.position.set(0,.975,9)
  camera.lookAt(0,0,0)
  const sun=new T.DirectionalLight(0xffedd1,2.67)
  sun.position.set(4.1,4.55,-2.35)
  sun.target.position.y=.8
  sun.castShadow=true
  Object.assign(sun.shadow.camera,{left:-1.55,right:1.55,top:1.55,bottom:-1.55,near:.9,far:10})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(512,512)
  sun.shadow.normalBias=.011
  sun.shadow.bias=-.00055
  sun.shadow.radius=2
  const bounce=new T.DirectionalLight(0xfff9ef,.79)
  bounce.position.set(-2,2.5,4)
  const sky=new T.HemisphereLight(0xf5fbff,0x9cbde4,1.21)
  scene.add(sun,sun.target,sky,bounce)
  const map={value:null},state={value:new T.Vector4()}
  let bear,target,started=false,drawn=false,action=0,inFrame=false,lastActivity=0,lastDraw=0
  let dinners=0,lastYaw=opt.yaw
  const previous=new T.Color()
  const uniforms={visitor:map,hello:state}
  function fail(e){
    bear=null;map.value=null;state.value.x=0;opt.bearReady=false
    opt.repaint?.()
    console.warn('观景窗未能加载北极熊',e)
  }
  async function create(){
    started=true
    const model=await seatedBear()
    model.pose(visitPose(0,10,10,1,0,0))
    scene.add(model.root)
    const density=renderer.capabilities.maxTextureSize>=4096&&Math.max(renderer.domElement.width,renderer.domElement.height)>3000?256:192
    target=new T.WebGLRenderTarget(viewWidth*density,viewHeight*density,{samples:Math.min(2,renderer.capabilities.maxSamples)})
    target.texture.minFilter=T.LinearMipmapLinearFilter
    target.texture.generateMipmaps=true
    if(renderer.compileAsync){
      const shadow=renderer.shadowMap.enabled
      let compiled
      try{
        renderer.shadowMap.enabled=true
        compiled=renderer.compileAsync(scene,camera)
      }finally{renderer.shadowMap.enabled=shadow}
      await compiled
    }
    bear=model;opt.revision++
  }
  function draw(){
    const last=renderer.getRenderTarget(),alpha=renderer.getClearAlpha(),shadow=renderer.shadowMap.enabled
    renderer.getClearColor(previous)
    try{
      renderer.shadowMap.enabled=true
      renderer.setRenderTarget(target)
      renderer.setClearColor(0,0)
      renderer.render(scene,camera)
    }finally{
      renderer.setRenderTarget(last)
      renderer.setClearColor(previous,alpha)
      renderer.shadowMap.enabled=shadow
    }
    if(!drawn){
      drawn=true;map.value=target.texture
      opt.bearReady=true;opt.repaint?.()
    }
  }
  function update(time,dt,still,west){
    if(opt.progress<.99)return
    const distance=Math.abs(angle((opt.yaw-seatYaw)*radians))
    const half=Math.atan(sensor(opt.w/(2*opt.f),0)[0])
    const visible=distance<half+.122
    if(!started&&distance<half+.65)create().catch(fail)
    if(!bear)return
    const gap=lastActivity?(time-lastActivity)*.001:dt
    lastActivity=time
    if(gap>1.6&&!still){motion.advance(1,false,false,0,0,false);inFrame=false}
    if(!visible){
      state.value.x=0;inFrame=false
      motion.advance(dt,false,false,0,0,still)
      return
    }
    const over=(west.aim.value.x*1672-x)/unit,above=(west.aim.value.y*941-y)/unit+1.51
    const clicked=action!==opt.hello||dinners!==opt.dinners
    if(action!==opt.hello){action=opt.hello;motion.greet()}
    if(dinners!==opt.dinners){dinners=opt.dinners;motion.feed()}
    inFrame=inFrame||distance<half-.035||clicked
    const step=gap>1.6?dt:Math.min(.24,gap)
    const steady=distance<half-.089&&Math.abs(opt.yaw-lastYaw)<.025&&!opt.touring&&!opt.dragging
    lastYaw=opt.yaw
    const act=motion.advance(step,inFrame,opt.track&&west.aim.value.z>.35,over,above,still,
      opt.hover==='basket',steady)
    const pose=act||visitPose(0,10,10,1,0,0,still)
    const idle=!pose.lunch&&!pose.raise&&!pose.cover&&!pose.one&&!pose.blink&&!pose.reveal
    // Reuse the offscreen texture between small changes of the resting
    // pose. Camera projection, snowfall and the reflection still run live.
    if(!still&&!clicked&&state.value.x&&time-lastDraw<(idle?32:12))return
    lastDraw=time
    bear.pose(pose)
    state.value.set(1,pose.breath,pose.turn,pose.stretch)
    draw()
  }
  return {uniforms,update(now,dt,still,west){
    try{update(now,dt,still,west)}catch(e){fail(e)}
  }}
}

// Keep the ice lip from the photograph in front of the feet. Only the
// original patch of open water reflects the moving silhouette.
export const visitLight=`
uniform sampler2D visitor;
uniform vec4 hello;
vec3 bearLight(vec3 waterColour,vec2 st,float t,float dusk,float night,inout float coverage){
  vec2 p=st*vec2(1672.,941.);
  vec2 q=(p-vec2(${x}.,${y}.))/${unit}.;
  if(abs(q.x)>1.619||q.y< -${top}||q.y>1.14)return waterColour;
  vec3 tint=mix(vec3(.995,1.,1.02),vec3(1.,.743,.654),dusk);
  tint=mix(tint,vec3(.248,.435,.662),night);
  vec2 uv=vec2(.5+q.x/${viewWidth.toFixed(5)},1.-(q.y+${top})/${viewHeight.toFixed(5)});
  float depth=p.y-${water}.-1.96*sin(q.x*4.2)-.87*sin(q.x*12.);
  if(depth>0.){
    float rip=ns(vec2(p.x*.033,p.y*.51)+vec2(.26*t,.055*t))-.5;
    float lip=smoothstep(0.,3.,depth)*(1.-smoothstep(11.,62.,depth));
    lip*=1.-smoothstep(601.,616.,p.y+.21*(p.x-940.));
    float reflectedHeight=.04+1.935*depth/${unit}.+rip*.216;
    vec2 reflectUV=vec2(uv.x+rip*(.018+.00096*depth),1.-(${top}-reflectedHeight)/${viewHeight.toFixed(5)});
    vec4 glint=texture2D(visitor,reflectUV,1.58);
    vec3 lit=vec3(.63,.85,1.)*sqrt(max(vec3(0.),glint.rgb))*tint;
    waterColour=mix(waterColour,lit,lip*glint.a*(.34+.21*rip));
    return waterColour;
  }
  float castShade=glow((q-vec2(-.38,-.028))/vec2(.73,.108));
  float occlusion=glow((q-vec2(0.,.054))/vec2(.77,.097));
  float feet=glow((vec2(abs(q.x),q.y)-vec2(.451,.084))/vec2(.263,.069));
  float wicker=glow((q-vec2(${creel.x},.004))/vec2(.33,.066))+
    .68*glow((q-vec2(.953,.002))/vec2(.393,.094));
  waterColour*=1.-vec3(.48,.364,.231)*min(1.,castShade*.67+.62*occlusion+.63*feet+wicker);
  vec4 cub=texture2D(visitor,uv,-.31);
  vec3 linearCoat=cub.rgb/max(.01,cub.a);
  vec3 col=sRGBTransferOETF(vec4(linearCoat,1.)).rgb*tint;
  // Pick up the polar sky on fur already lit by the high rear key.
  // Keep this out of the shadows, eyes and black paw pads.
  col+=vec3(.065,.164,.169)*night*smoothstep(.59,.995,linearCoat.r);
  float mist=.032+.031*night;
  col=mix(col,vec3(.68,.813,.924)*tint,mist);
  coverage=cub.a*(1.-smoothstep(.099,.129,q.y+.018*ns(p*.81)));
  waterColour=mix(waterColour,col,coverage);
  if(hello.y>.001){
    vec2 breath=q-vec2(.17+.6*hello.z+.18*(1.-hello.y),-1.507-hello.w);
    float vapour=ns(breath*4.-vec2(.88,-.38)*t)*.75+.25*ns(breath*11.-t*.86);
    float steam=glow(breath/vec2(.362,.145))*vapour*hello.y;
    waterColour=mix(waterColour,tint,steam*.54);
  }
  return waterColour;
}`
