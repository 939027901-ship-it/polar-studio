import * as T from 'three'
import {seatedBear} from '../src/visitorModel.js'
import {visitPose} from '../src/floe.js'
import {lunchPose,mealEnd,offerEnd,catchEnd} from '../src/supper.js'

const $=s=>document.querySelector(s)
const canvas=$('canvas'), scrub=$('#scrub'), play=$('#play')
const english=()=>document.documentElement.lang==='en'
const still=matchMedia('(prefers-reduced-motion: reduce)')
const lengths={lunch:mealEnd+(catchEnd-offerEnd),wave:3.5,peek:3.28}
const labels={
  lunch:['抛鱼','Catch','拖动镜头转个角度。把时间停在 4.63 秒，看看鱼到达最高点时，熊掌和眼睛分别朝向哪里。','Drag to turn the view. Pause at 4.63 seconds and compare the paws and the gaze as the fish reaches its peak.'],
  wave:['招手','Wave','留意肩膀和爪尖。肩膀先抬起，爪尖才开始左右摆动，最后轻轻垂下。','Watch the shoulder lift first. The paw swings from side to side before the arm settles back down.'],
  peek:['捉迷藏','Peekaboo','把速度调到四分之一。留意它睁开一只眼睛偷看的瞬间，和露出脸后的轻轻一抖。','Switch to quarter speed to catch a peek between the paws, then watch the little shudder after the reveal.']
}
let act='lunch',t=still.matches?4.63:0,running=!still.matches,yaw=-.13,rate=1,dirty=true
function language(en){
  document.documentElement.lang=en?'en':'zh-CN'
  $('#lang').textContent=en?'中文':'EN'
  $('h1').textContent=en?'A polar bear’s lunch':'北极熊的午餐'
  document.title=$('h1').textContent+' · Polar Studio'
  canvas.setAttribute('aria-label',en?'Drag or press left and right to rotate':'左右拖动或使用左右键旋转模型')
  scrub.setAttribute('aria-label',en?'Animation time':'动作时间')
  $('#speed').setAttribute('aria-label',en?'Playback speed':'播放速度')
  $('#back').setAttribute('aria-label',en?'Open Polar Studio':'进入极地工作室')
  for(const btn of document.querySelectorAll('[data-act]')){
    const k=btn.dataset.act
    btn.textContent=labels[k][+en]
    btn.setAttribute('aria-pressed',String(k===act))
  }
  $('#hint').textContent=labels[act][en?3:2]
  pause(!running)
}
function pause(stopped){
  running=!stopped
  play.setAttribute('aria-pressed',String(running))
  play.setAttribute('aria-label',english()?running?'Pause':'Play':running?'暂停':'播放')
  dirty=true
}
language(!/^zh/i.test(navigator.language))
$('#lang').onclick=()=>language(!english())
$('#speed').onclick=e=>{
  rate=rate===1?.5:rate===.5?.25:1
  e.currentTarget.textContent=rate+'×'
}
play.onclick=()=>pause(running)
scrub.oninput=()=>{t=Number(scrub.value);pause(true)}
document.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||!['Comma','Period'].includes(e.code))return
  t=T.MathUtils.clamp(t+(e.code==='Comma'?-1:1)/60,0,lengths[act])
  pause(true)
  e.preventDefault()
})
for(const b of document.querySelectorAll('[data-act]'))b.onclick=()=>{
  act=b.dataset.act
  scrub.max=lengths[act].toFixed(2)
  t=still.matches?{lunch:4.63,wave:1.38,peek:1.46}[act]:0
  pause(still.matches)
  language(english())
}
still.addEventListener('change',()=>{if(still.matches)pause(true)})
let drag
canvas.onpointerdown=e=>{drag={id:e.pointerId,start:e.clientX,yaw};canvas.setPointerCapture(e.pointerId)}
function turn(to){yaw=T.MathUtils.clamp(to,-.98,.98);dirty=true}
canvas.onpointermove=e=>{
  if(drag?.id===e.pointerId)turn(drag.yaw+3*(e.clientX-drag.start)/canvas.clientWidth)
}
canvas.onlostpointercapture=()=>{drag=undefined}
canvas.ondblclick=()=>turn(0)
canvas.onkeydown=e=>{
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
    turn(yaw+(e.key==='ArrowRight'?.07:-.07))
    e.preventDefault()
  }else if(e.code==='Space'){pause(running);e.preventDefault()}
}

// The source clip is computed from absolute time, so seeking works both ways.
function sample(age){
  const pose=visitPose(age,act==='wave'?age:10,act==='peek'?age:10,1,0,0)
  return act==='lunch'?lunchPose(pose,age,true):pose
}
async function init(){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true})
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFSoftShadowMap
  renderer.setClearColor(0,0)
  const camera=new T.OrthographicCamera(-2,2,2,-2,.1,35)
  const scene=new T.Scene()
  const sun=new T.DirectionalLight(0xffefdb,2.7)
  sun.position.set(4.1,4.55,-2.35)
  sun.target.position.y=.8
  sun.castShadow=true
  Object.assign(sun.shadow.camera,{left:-2.05,right:2.05,top:2.1,bottom:-2.1,near:.9,far:11})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(1024,1024)
  sun.shadow.normalBias=.006
  sun.shadow.bias=-.00045
  const fill=new T.DirectionalLight(0xfff9ef,.8)
  fill.position.set(-2,2.5,4)
  const sky=new T.HemisphereLight(0xf5fbff,0x9cbde4,1.27)
  const shade=new T.ShadowMaterial({color:0x2c6990,opacity:.17})
  shade.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 groundPosition;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ngroundPosition=position.xy;')
    shader.fragmentShader='varying vec2 groundPosition;\n'+shader.fragmentShader.replace('#include <tonemapping_fragment>',
      'gl_FragColor.a*=1.-smoothstep(.92,1.64,length(groundPosition));\n#include <tonemapping_fragment>')
  }
  const ground=new T.Mesh(new T.PlaneGeometry(15,15),shade)
  ground.rotation.x=-Math.PI/2
  ground.position.y=-.017
  ground.receiveShadow=true
  scene.add(sky,sun,sun.target,fill,ground)
  const contact=new T.Mesh(new T.PlaneGeometry(4,2.8),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:'varying vec2 p; void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 p;
      void main(){
        vec2 a=(p+vec2(.05,.14))*vec2(1.5,1.8);
        vec2 b=(p-vec2(1.096,-.225))*3.7;
        float s=.42*exp(-dot(a,a)*1.3)+.37*exp(-dot(b,b));
        gl_FragColor=vec4(.084,.238,.375,s);
      }`
  }))
  contact.rotation.x=-Math.PI/2
  contact.position.y=-.009
  scene.add(contact)
  const bear=await seatedBear()
  scene.add(bear.root)
  const size=()=>{
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!(w&&h))return
    const extent=Math.max(1.61,1.93*h/w)
    Object.assign(camera,{left:-extent*w/h,right:extent*w/h,top:extent,bottom:-extent})
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(devicePixelRatio,2))
    renderer.setSize(w,h,false)
    dirty=true
  }
  new ResizeObserver(size).observe(canvas)
  size()
  $('#status').hidden=true
  let last=performance.now()
  function frame(now){
    const dt=Math.min(.06,(now-last)/1000)
    last=now
    if(running||dirty){
      if(running)t=(t+dt*rate)%lengths[act]
      const centre=new T.Vector3(.24,1.23,0)
      camera.position.set(centre.x+9*Math.sin(yaw),2.65,9*Math.cos(yaw))
      camera.lookAt(centre)
      bear.pose(sample(t))
      renderer.render(scene,camera)
      $('output').value=t.toFixed(2)+' / '+scrub.max
      scrub.value=t.toFixed(2)
      dirty=false
      if(!document.documentElement.dataset.loaded)document.documentElement.dataset.loaded='true'
    }
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}
init().catch(error=>{
  console.error(error)
  $('#status').textContent=english()?'3D view unavailable. Watch the clip on GitHub.':'暂时无法加载三维画面，可在 GitHub 查看实录。'
})
