import * as T from 'three'
import {rng,paint} from './art.js'
import {arcticChar} from './char.js'
import {waterline} from './iceLead.js'
import {catchPose,duration,ease,strike} from './fishingMotion.js'

const {PI,sin,cos,min,abs}=Math
const {clamp}=T.MathUtils
function spray(group){
  const random=rng(56529),node=new T.Object3D(),velocity=new T.Vector3(),upAxis=new T.Vector3(0,1,0)
  const drops=[],events=[
    // Release from the outward rim of each sheet. Gravity is in lake units.
    [1.48,148,0,.46,4.56,2.39,.5],[1.63,244,-.11,-.46,5.83,2.74,.49],
    [1.85,117,.14,-.13,3.87,2.55,.62],[3.013,151,0,.58,3.97,1.84,.412],
    [3.9,45,-.29,1.26,2.87,1.62,.184],[4.13,37,.31,1.22,2.66,1.4,.17],
    [5.46,84,0,.43,3.53,1.83,.369]
  ]
  for(const [at,count,x,z,up,out,rad] of events){
    for(let i=0;i<count;i++){
      const a=random()*2*PI,b=rad*(random()*.533+.91),v=out*(.24+random()*.73)
      const k=.27+.77*random()
      drops.push({start:at+random()*.174,x:x+cos(a)*b,z:z+sin(a)*b,
        vx:cos(a)*v,vy:k*up,vz:sin(a)*v+.32,r:.0043+.022*random()**3,h:.61+random()*.59})
    }
  }
  for(let i=0;i<171;i++){
    const shake=i>=93,a=PI*2*random(),r=shake?.221:.152
    const start=shake?6.69+random()*.42:3.44+random()*2.95
    drops.push({start,drip:true,r:.0045+random()*.009,h:1.13,
      x:r*cos(a),z:-.1+r*sin(a),vx:cos(a)*(shake?2.93:.62),vy:shake?random()*1.9:-random()*.51,vz:sin(a)*(shake?2.46:.47)})
  }
  drops.sort((a,b)=>a.start-b.start)
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{tone:{value:new T.Color()}},
    vertexShader:`varying vec3 n;void main(){
      n=normalize(normalMatrix*mat3(instanceMatrix)*normal);
      gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
    }`,
    fragmentShader:`uniform vec3 tone;varying vec3 n;
    void main(){
      float rim=pow(1.-abs(n.z),2.);
      float light=smoothstep(-.29,.66,n.y-.65*n.x);
      vec3 c=mix(vec3(.18,.48,.702),vec3(1.),clamp(light+.48*rim,0.,1.));
      gl_FragColor=vec4(c*tone,.51+.36*rim+.21*light);
      #include <colorspace_fragment>
    }`
  })
  const beads=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),material,drops.length)
  beads.instanceMatrix.setUsage(T.DynamicDrawUsage)
  beads.frustumCulled=false;beads.renderOrder=5;group.add(beads)
  return (t,head,quiet,night,dusk)=>{
    if(t<1.42)for(const d of drops)if(d.drip)d.origin=null
    let count=0
    material.uniforms.tone.value.setRGB(1-.67*night,1-.54*night-.21*dusk,1-.31*night-.39*dusk)
    for(const d of drops){
      const age=t-d.start
      if(age<0)break
      if(quiet||age>1.28)continue
      if(d.drip&&!d.origin)d.origin=head.clone()
      const y=(d.origin?.y||0)+age*(d.vy-age*4.905)
      if(y<=0)continue
      const r=d.r*(.4+.6*ease(y,0,.091))
      node.position.set((d.origin?.x||0)+d.x+d.vx*age,y,(d.origin?.z||0)+d.z+d.vz*age)
      node.scale.set(r,r*d.h*(1+abs(d.vy-9.81*age)*.375),r)
      node.quaternion.setFromUnitVectors(upAxis,velocity.set(d.vx,d.vy-9.81*age,d.vz).normalize())
      node.updateMatrix();beads.setMatrixAt(count++,node.matrix)
    }
    beads.visible=!!count;beads.count=count
    if(count){
      beads.instanceMatrix.clearUpdateRanges();beads.instanceMatrix.addUpdateRange(0,count*16)
      beads.instanceMatrix.needsUpdate=true
    }
  }
}

function handShadows(group){
  const stamp=paint(64,64,c=>{
    const grad=c.createRadialGradient(32,32,0,32,32,32)
    grad.addColorStop(0,'#061629e6');grad.addColorStop(.42,'#10335980');grad.addColorStop(1,'#16345100')
    c.fillStyle=grad;c.fillRect(0,0,64,64)
  })
  const geo=new T.PlaneGeometry(.71,.86).rotateX(-PI/2)
  const pads=[-1,1].map(side=>{
    const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({map:stamp,transparent:true,depthWrite:false}))
    mesh.renderOrder=4;group.add(mesh)
    return {side,mesh}
  })
  return act=>{
    for(const {side,mesh} of pads){
      const [out,y,z,,,plant]=act.limb(true,side)
      const h=act.y+1.095*(y*cos(act.pitch)*(1-act.squat)-(.55+z)*sin(act.pitch))
      mesh.visible=plant>.1&&h<.16
      if(mesh.visible){
        mesh.material.opacity=.74*plant*(1-ease(h,.028,.162))
        mesh.position.set(side*.29+out,.024,act.advance+1.095*((.55+z)*cos(act.pitch)+y*sin(act.pitch)))
      }
    }
  }
}

export function fishing(parent,bear,environment){
  const lead=new T.Group(),head=new T.Vector3(),dir=new T.Vector3()
  parent.add(lead);lead.visible=false
  const water=waterline(lead,bear,environment),mist=spray(lead),grip=arcticChar(bear),pads=handShadows(lead)
  let side=1,heading=1,angle=0,quiet=false,act=null,dark=0,dusk=0
  const coat=bear.root.children[0].material,dry=coat.color.clone(),wet=new T.Color(0x8eb2c5)
  function reset(){
    lead.visible=false;act=null
    coat.color.copy(dry);coat.roughness=.94
    grip(null)
  }
  function begin(point,yaw,screen,aspect,still){
    reset();quiet=still;angle=yaw
    side=screen>.552?-1:screen<.448?1:sin(yaw)<-.12?-1:1
    heading=side*clamp((aspect-.51)*1.33+.166,.16,1.14)
    lead.rotation.y=heading
    lead.position.copy(point)
    lead.position.x+=.32*sin(heading);lead.position.z+=.32*cos(heading)
  }
  function update(t,point,night,sunset){
    act=catchPose(t,angle,heading,side,quiet)
    point.copy(lead.position)
    point.x+=act.advance*sin(heading);point.z+=act.advance*cos(heading)
    lead.visible=t>=strike&&t<10.48
    dark=night;dusk=sunset
    if(lead.visible){
      water.update(t,night,sunset,quiet)
      pads(act)
    }
    coat.color.copy(dry).lerp(wet,act.wet*.376)
    coat.roughness=.94-.51*act.wet
    return act
  }
  const inverse=new T.Quaternion()
  function finish(t,renderer,camera){
    if(!act)return
    if(lead.visible){
      bear.muzzle(head,dir)
      head.sub(lead.position).applyQuaternion(inverse.copy(lead.quaternion).invert())
      mist(t,head,quiet,dark,dusk)
      water.draw(renderer,camera,t)
    }
    grip(act,side,quiet,dark,dusk)
    if(t>=duration)reset()
  }
  return {begin,update,finish,reset,duration,prepare:water.prepare}
}
