import {pelt} from './pelt.js'
import {bindBear,portraitMuzzle} from './bearRig.js'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {group,mesh,flat,paint,PI,TAU,rng} from './art.js'

const {sin,cos,abs,max,min,floor}=Math,{smoothstep:ss,lerp}=T.MathUtils
const original=new GLTFLoader().loadAsync('bear.glb')
const print=paint(128,164,(c,w,h)=>{
  function pad(x,y,a,b){
    c.beginPath();c.ellipse(x,y,a,b,0,0,TAU);c.fillStyle='#c8cfe0';c.fill()
    c.beginPath();c.ellipse(x,y-3,a-1,b-2,0,0,TAU);c.fillStyle='#233248';c.fill()
  }
  pad(64,103,42,43);pad(64,76,44,24)
  for(let i=-2;i<3;i++)pad(64+i*20,32+3*i*i,8,11)
})
export function footprints(scene){
  const total=82,material=flat(0xffffff,{map:print,depthWrite:false,transparent:true,opacity:.41,polygonOffset:true,polygonOffsetFactor:-1})
  const track=new T.InstancedMesh(new T.PlaneGeometry(.266,.443).rotateX(-PI/2),material,total)
  track.frustumCulled=false;scene.add(track)
  const p=new T.Object3D(),dust=new Float32Array(180*3),particles=[],rnd=rng(361)
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(dust,3))
  const powder=new T.Points(geo,new T.PointsMaterial({color:0xf3f9ff,transparent:true,opacity:.53,size:.057,depthWrite:false,map:paint(32,32,c=>{
    const g=c.createRadialGradient(16,16,0,16,16,16);g.addColorStop(0,'#fff');g.addColorStop(1,'#fff0');c.fillStyle=g;c.fillRect(0,0,32,32)
  })}))
  powder.frustumCulled=false;scene.add(powder)
  let next=0,spray=0
  function clear(){next=0;spray=0;track.count=0;particles.length=0;dust.fill(-700);geo.attributes.position.needsUpdate=true}
  clear()
  function contact(a,b,c,angle,t,speed,slope=0){
    p.position.set(a,b+.022,c);p.rotation.set(slope,angle+PI,0,'YXZ');p.updateMatrix()
    track.setMatrixAt(next++%total,p.matrix);track.count=min(next,total);track.instanceMatrix.needsUpdate=true
    scatter(a,b,c,angle,t,speed)
  }
  function scatter(a,b,c,angle,t,speed,round=false){
    for(let i=0;i<Math.round(4+speed*18);i++){
      const k=spray++%180
      if(round)angle=rnd()*TAU
      particles[k]={a,b,c,t,vx:(rnd()-.5)*1.1-sin(angle)*speed*rnd()*2,vz:(rnd()-.5)*1.1-cos(angle)*speed*rnd()*2,vy:.28+rnd()*(.94+speed*1.33)}
    }
  }
  function update(t){
    for(let i=0;i<particles.length;i++){
      const {a,b,c,t:when,vx,vy,vz}=particles[i],age=t-when
      dust[3*i]=a+age*vx;dust[3*i+1]=age>.56||age<0?-500:b+age*(vy-age*5.4);dust[3*i+2]=c+age*vz
    }
    geo.attributes.position.needsUpdate=true
  }
  return {contact,clear,update,flurry:(x,z,time)=>scatter(x,0,z,0,time,1.45,true)}
}

// The CC0 source is a neutral mesh. In bind space Z points toward the nose.
// Derive four independent leg weights below the brisket, a flexible neck,
// and separate shoulder/hip sway. The same animal plays both sequences.
export function makeBear({portrait=false}={}){
  const root=new T.Group()
  const face=new T.Group(),pivot=new T.Vector3(0,1.022,.802)
  const lids={value:0},rotate=new T.Euler(0,0,0,'YXZ')
  let emote,smoothSeams
  let p,bind,weights,num=0,phase=0,time=-1,fur,groom,eyes=[],tip=0,headTurn=0,headRaise=0
  const limbs=[-1,1].flatMap(side=>[false,true].map(front=>({side,front,ground:false})))
  const ready=original.then(asset=>{
    const sourceMesh=asset.scene.getObjectByProperty('isMesh',true)
    const g=sourceMesh.geometry.clone(),coat=sourceMesh.material.clone()
    coat.color.setRGB(1.145,1.11,1.06);coat.metalness=0;coat.roughness=.94
    coat.normalScale.set(.68,.68);coat.side=T.FrontSide
    coat.onBeforeCompile=s=>{
      s.uniforms.blink=lids
      s.vertexShader='attribute vec3 rest;attribute vec4 tissue;varying vec4 lipColor;varying vec3 skull;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nskull=rest;lipColor=tissue;')
      s.fragmentShader='uniform float blink;varying vec4 lipColor;varying vec3 skull;\n'+s.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        diffuseColor.rgb=diffuseColor.rgb*(1.-lipColor.a)+diffuse*lipColor.rgb;
        // Use a crease in the real eyelid surface. The neutral scan contains
        // a painted eye that must not show through the moving lids.
        vec3 orbit=vec3(abs(skull.x),skull.yz)-vec3(.112,1.052,1.454);
        float d=length(orbit);
        if(d<.091){
          float r=dot(orbit.xz,vec2(.58,-.815));
          float u=r/.028;
          float h=orbit.y-.004*u;
          float shade=smoothstep(.01,.069,length(vec2(r,h*1.48)));
          float edge=1.-smoothstep(.68,1.06,abs(u));
          float crest=.003-.006*u*u;
          float line=1.-smoothstep(.001,.0056,abs(h-crest));
          vec3 fold=mix(vec3(.39,.365,.33),vec3(.746,.761,.768),shade);
          fold+=.14*blink*(1.-shade);
          fold=mix(fold,vec3(.023,.018,.016),edge*line*smoothstep(.49,.86,blink));
          diffuseColor.rgb=mix(diffuseColor.rgb,diffuse*fold,1.-smoothstep(.042,.09,d));
        }`)
      s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
        float rim=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.6);
        outgoingLight+=diffuseColor.rgb*vec3(.22,.26,.33)*rim;
        #include <opaque_fragment>`)
    }
    fur=mesh(root,g,coat);fur.castShadow=true;fur.receiveShadow=true;fur.frustumCulled=false
    // Skin, reflection, shadows and underwater refraction share one surface.
    num=g.attributes.position.count
    const muzzle=bindBear(g.attributes.position.array,g.index.array)
    emote=muzzle.pose;bind=muzzle.bind;weights=muzzle.weights;smoothSeams=muzzle.smoothSeams
    const uv=new Float32Array(muzzle.count*2)
    uv.set(g.attributes.uv.array)
    for(let i=num;i<muzzle.count;i++){
      uv[2*i]=uv[2*8679];uv[2*i+1]=uv[2*8679+1]
    }
    p=new T.BufferAttribute(new Float32Array(bind.length),3).setUsage(T.DynamicDrawUsage)
    // At the studio window the animal sits upright. Keep the original scan,
    // UVs and articulated muzzle above the collar, with an inset neck joint.
    if(portrait){
      const indices=[]
      for(let i=0;i<muzzle.faces.length;i+=3){
        const a=muzzle.faces[i],b=muzzle.faces[i+1],c=muzzle.faces[i+2]
        if(Math.min(bind[a*3+2],bind[b*3+2],bind[c*3+2])>.91)
          indices.push(a,b,c)
      }
      g.setIndex(indices)
      for(let i=0;i<bind.length;i+=3){
        const collar=1-ss(bind[i+2],.92,1.145)
        bind[i]*=1-.29*collar
        bind[i+1]-=.21*collar
        bind[i+2]+=.07*collar
      }
    }else g.setIndex(muzzle.faces)
    g.setAttribute('position',p)
    g.deleteAttribute('normal')
    g.setAttribute('uv',new T.BufferAttribute(uv,2))
    g.setAttribute('rest',new T.BufferAttribute(bind.slice(),3))
    g.setAttribute('tissue',new T.BufferAttribute(muzzle.tissue,4))
    root.add(face)
    for(let i=1;i<num;i++)if(bind[3*i+2]>bind[3*tip+2])tip=i
    pose(0,0,0,0)
    g.computeVertexNormals();smoothSeams(g.attributes.normal.array);g.computeBoundingSphere()
    if(!portrait)groom=pelt(root,g)
    for(const side of [-1,1]){
      let k=0,min=Infinity
      for(let j=0;j<num;j++){
        const d=(Math.abs(bind[j*3]-side*.111))**2+(bind[j*3+1]-1.05)**2+(bind[j*3+2]-1.45)**2
        if(d<min){k=j;min=d}
      }
      const eye=new T.Mesh(new T.SphereGeometry(1,24,16),new T.MeshStandardMaterial({color:0x211d1b,roughness:.24}))
      const gleam=new T.Mesh(new T.SphereGeometry(portrait?.225:.186,10,7),new T.MeshBasicMaterial({color:0xe0eff9}))
      gleam.position.set(-.23*side,.31,.875);eye.add(gleam)
      const socket=new T.Quaternion().setFromEuler(new T.Euler(0,side*.91,.11*side,'YXZ'))
      const offset=new T.Vector3(side*.118-bind[k*3],1.052-bind[k*3+1],1.457-bind[k*3+2])
      root.add(eye);eyes.push({eye,k,socket,offset})
    }
    if(portrait)portraitPose({blink:0})
    else pose(0,0,0,0)
  })
  let lastJaw,lastSmile,lastLick
  function portraitPose(act){
    // The neck joint turns the entire skull. No second gait solve is
    // needed while the lake is out of view.
    lids.value=act.blink
    const a=p.array
    const jaw=act.jaw||0,smile=act.smile||0,lick=act.lick||0
    if(lastJaw!==jaw||lastSmile!==smile||lastLick!==lick){
      lastJaw=jaw;lastSmile=smile;lastLick=lick
      emote(act)
      a.set(bind)
      portraitMuzzle(a,jaw,smile)
      p.needsUpdate=true
      fur.geometry.computeVertexNormals()
      smoothSeams(fur.geometry.attributes.normal.array)
    }
    for(const {eye,k,socket,offset} of eyes){
      eye.position.fromArray(a,3*k).add(offset)
      eye.quaternion.copy(socket)
      eye.scale.set(.036,.03*max(.01,1-act.blink),.027*(1-.91*act.blink))
      eye.visible=act.blink<.865
    }
  }
  function pose(speed,t,lean=0,air=0,traces=null,slope=0,act=null){
    if(!p)return
    const dt=time<0?0:min(.063,max(0,t-time));time=t
    const v=min(1,speed),moving=ss(v,0,.17),run=ss(v,.33,.83)
    phase+=dt*moving*(.632+v*1.677)
    const cycle=phase*TAU,bodyBob=(.019+.04*run)*cos(cycle*2)*moving+.01*sin(t*1.74)
    const sway=.038*sin(cycle)*moving*(1-.7*run),roll=(.049*sin(cycle)+.037*run*sin(cycle+1.14))*moving+.09*lean
    let look=(-.22+.205*sin(t*.63)+.088*cos(.937*t)+headTurn)*(1-moving)+.153*lean
    let raise=(.066+.054*sin(t*.92)+headRaise)*(1-moving)+moving*(.066*cos(cycle+.32)-.034)+air*.071
    if(act){
      look=lerp(look,act.look,act.control)
      raise=lerp(raise,act.raise,act.control)
    }
    const control=act?.control||0
    const turn=look*control,tilt=(act?.tilt||0)*control
    const blink=lids.value=act?.blink||0
    const throat=act?.gulp||0
    face.quaternion.setFromEuler(rotate.set(-tilt,turn,(act?.cock||0)*control,'YXZ'))
    face.position.copy(pivot).applyQuaternion(face.quaternion).multiplyScalar(-1).add(pivot)
    face.position.y+=bodyBob+raise
    const matrix=face.matrix
    face.updateMatrix()
    const m=matrix.elements
    emote(act)
    const drive=(.342+.262*run)*moving
    for(const leg of limbs){
      const {side,front}=leg
      const offset=front?.254:0
      const gait=phase+offset+(side<0?.5:0)+run*((side<0?-.355:0)+(front?.216:0))
      const u=gait-floor(gait),contact=.623-.285*run
      const foot=u<contact
      const swing=foot?0:(u-contact)/(1-contact)
      const travel=foot?1-2*u/contact:-cos(PI*swing)
      leg.z=drive*travel*(1-air)+(front?.283:-.29)*air
      leg.y=(.157+.18*run)*sin(swing*PI)*moving+air*.207
      leg.knee=(front?-.159:.138)*moving*sin(swing*PI)+(front?-.074:.083)*air
      leg.x=side*.03*sin(swing*PI)*moving
      leg.plant=0
      if(act){
        const [out,up,reach,bend,sole=0,plant=0]=act.limb(front,side)
        leg.x+=out;leg.y+=up;leg.z+=reach;leg.knee+=bend;leg.sole=sole
        leg.plant=plant
        // Roll the forearm section as it changes from vertical to reaching
        // almost horizontally over the rim, keeping volume at the wrist.
        const rotation=Math.min(1.25,Math.max(0,Math.atan2(reach+.07,.985-up)-.13))
        leg.sin=sin(rotation);leg.cos=cos(rotation)
      }
      if(!leg.ground&&foot&&moving>.25&&air<.065&&traces){
        const yaw=root.rotation.y,fx=side*(front?.236:.165),fz=leg.z+(front?.546:-.661)
        traces.contact(root.position.x+fx*cos(yaw)+fz*sin(yaw),root.position.y+fz*slope,
          root.position.z+fz*cos(yaw)-fx*sin(yaw),yaw,t,v,slope)
      }
      leg.ground=foot
    }
    const a=p.array
    for(let i=0,k=0;i<a.length;i+=3,k+=6){
      const x=bind[i],y=bind[i+1],z=bind[i+2],w=weights[k],leg=limbs[weights[k+1]],n=weights[k+2]
      const fore=weights[k+3],upper=weights[k+4],ankle=weights[k+5]
      const oscillate=2*fore-1
      const twist=oscillate*roll
      const neckTurn=n*look*(1-control)
      a[i]=x+upper*(sway*oscillate+twist*(y-.72))+(z-.512)*neckTurn+w*leg.x
      a[i+1]=y+upper*(bodyBob-twist*x+.028*run*oscillate*sin(cycle))+n*raise+w*(act&&leg.front?
        leg.y+leg.sole*(z-.55)*ankle:leg.y*ankle)
      a[i+2]=z+w*(leg.z*(.54+.46*ankle)+leg.knee*(1-ankle))-x*neckTurn
      if(act&&leg.front&&leg.plant>0&&y<1.14&&z>-.08&&z<1.02){
        const shoulder=ss(y,.34,.69)
        const mask=ss(z,-.08,.06+.11*shoulder)*(1-ss(z,.866-.079*shoulder,1.02))*
          ss(abs(x),.012+.037*shoulder,.104+.218*shoulder)
        const wrist=1-ss(y,.108,1.14)
        const mid=ss(y,.113,.493)*(1-ss(y,.493,1.1))
        const radius=z-.55+.104*ss(y,.06,.44)
        const lift=leg.y*wrist+leg.sole*(z-.55)*ankle+leg.sin*mid*radius*.47
        const extend=leg.z*(1-ss(y,.085,1.064))+leg.knee*mid+radius*mid*(leg.cos-1.)
        a[i]+=leg.plant*(mask*(leg.x*wrist+.059*leg.side*leg.sin*mid)-w*leg.x)
        a[i+1]+=leg.plant*(mask*lift-w*(leg.y+leg.sole*(z-.55)*ankle))
        a[i+2]+=leg.plant*(mask*extend-w*(leg.z*(.54+.46*ankle)+leg.knee*(1-ankle)))
      }
      if(control&&z>.39&&y>.36){
        // An open jaw drops below the original neck falloff. It must still
        // follow the skull, even when the bear points its nose skyward.
        const head=z>1.21?1:ss(z,.443,1.185)*ss(y,.37,.636)
        const swallow=throat*(1-ss(y,.65,.8))*(1-ss(abs(z-(1.365-.6*act.throat)),.04,.29))*(1-ss(z,1.28,1.397))
        const ear=ss(y,1.23,1.36)*ss(z,.86,1.042)*(1-ss(z,1.234,1.4))
        const yy=y-.055*swallow+ear*(.022*act.smile-.038*blink)
        const cheek=ss(z,1.08,1.286)*(1-ss(z,1.38,1.525))*(1-ss(y,.86,1.017))
        const xx=x*(1+.076*swallow+.047*act.chew*ss(z,1.1,1.3)*(1-ss(y,.83,1))+.072*cheek*act.smile)
        const zz=z+ear*(.046*act.smile-.07*blink)
        // Blend the neck into a rigid skull instead of shearing the nose
        // upwards. Jaw and catch are children of this exact transform.
        a[i]+=head*(m[0]*xx+m[4]*yy+m[8]*zz+m[12]-x)
        a[i+1]+=head*(m[1]*xx+m[5]*yy+m[9]*zz+m[13]-bodyBob-raise-y)
        a[i+2]+=head*(m[2]*xx+m[6]*yy+m[10]*zz+m[14]-z)
      }
    }
    for(const {eye,k,socket,offset} of eyes){
      eye.position.copy(offset).applyQuaternion(face.quaternion)
      eye.position.x+=a[k*3];eye.position.y+=a[k*3+1];eye.position.z+=a[k*3+2]
      eye.quaternion.copy(face.quaternion).multiply(socket)
      eye.scale.set(.0235,.0156*max(.01,1-blink),.014*(1-.91*blink))
      eye.visible=blink<.865
    }
    if(act||fur.userData.flexed){
      fur.geometry.computeVertexNormals()
      smoothSeams(fur.geometry.attributes.normal.array)
    }
    fur.userData.flexed=!!act
    groom?.(act?.wet||0,face.quaternion)
    p.needsUpdate=true
  }
  function muzzle(point,dir){
    point.fromBufferAttribute(p,tip)
    point.y-=.048
    dir.set(point.x,point.y-.863,point.z-.58).normalize().applyQuaternion(root.quaternion)
    point.multiply(root.scale).applyQuaternion(root.quaternion).add(root.position)
  }
  function watch(turn,rise,dt){
    headTurn=T.MathUtils.damp(headTurn,turn,4.8,dt)
    headRaise=T.MathUtils.damp(headRaise,rise,5.6,dt)
  }
  return {root,face,pose,ready,muzzle,watch,portraitPose}
}
