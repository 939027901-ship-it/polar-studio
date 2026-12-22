import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {makeBear} from './bear.js'
import {rng} from './art.js'
import {provisions} from './creel.js'

const {sin,cos,PI,sqrt}=Math
const {smoothstep}=T.MathUtils
const v=(...p)=>new T.Vector3(...p)
const object=(parent,mesh,x=0,y=0,z=0)=>{
  mesh.position.set(x,y,z)
  parent.add(mesh)
  return mesh
}
const joint=(p,...xyz)=>object(p,new T.Group(),...xyz)
const sphere=new T.SphereGeometry(1,28,20)
const small=new T.SphereGeometry(1,14,10)
function form(parent,material,x,y,z,w,h,d){
  const m=object(parent,new T.Mesh(w<.14?small:sphere,material),x,y,z)
  m.scale.set(w,h,d)
  m.castShadow=m.receiveShadow=true
  return m
}

// Continuous rings along the torso or a bent arm. The two perpendicular
// radii are measured in the plane normal to the centreline at each station.
function volume(parent,material,rows,around=40){
  const g=new T.BufferGeometry(),idx=[],p=new T.BufferAttribute(new Float32Array((rows+1)*around*3),3)
  for(let j=0;j<rows;j++)for(let i=0;i<around;i++){
    const k=j*around+i,n=j*around+(i+1)%around
    idx.push(k,n,k+around,n,n+around,k+around)
  }
  g.setIndex(idx);g.setAttribute('position',p)
  const m=object(parent,new T.Mesh(g,material))
  m.castShadow=m.receiveShadow=true;m.frustumCulled=false
  const centre=v(),x=v(),z=v(),axis=v()
  function shape(curve,width){
    for(let row=0;row<=rows;row++){
      const t=row/rows
      curve.getPoint(t,centre);curve.getTangent(t,axis)
      x.set(1,0,0).addScaledVector(axis,-axis.x).normalize()
      z.crossVectors(x,axis)
      for(let i=0;i<around;i++){
        const r=i*2*PI/around
        const [rx,rz]=width(t,r)
        const a=rx*sin(r),b=rz*cos(r)
        p.setXYZ(row*around+i,centre.x+a*x.x+b*z.x,centre.y+a*x.y+b*z.y,centre.z+a*x.z+b*z.z)
      }
    }
    p.needsUpdate=true;g.computeVertexNormals()
  }
  return {mesh:m,shape}
}

// Guard hairs share a small number of triangle anchors. Their roots bend
// with the forearms and jaw. A strand tapers towards its sunlit end.
function fluff(mesh,count,length,seed,animated=false,head=false){
  const g=mesh.geometry,idx=g.index.array,p=g.attributes.position,n=g.attributes.normal
  const random=rng(seed),a=v(),b=v(),c=v()
  const areas=new Float32Array(idx.length/3)
  let area=0
  for(let i=0;i<idx.length;i+=3){
    a.fromBufferAttribute(p,idx[i])
    b.fromBufferAttribute(p,idx[i+1])
    c.fromBufferAttribute(p,idx[i+2])
    if(!head||(a.z+b.z+c.z)/3<1.49)area+=b.sub(a).cross(c.sub(a)).length()
    areas[i/3]=area
  }
  const geom=new T.InstancedBufferGeometry()
  geom.setAttribute('position',new T.Float32BufferAttribute([-.004,0,0,.004,0,0,0,1,0],3))
  const roots=new Float32Array(3*count),normals=new Float32Array(3*count),data=new Float32Array(4*count)
  const bind=new Uint16Array(3*count),weights=new Float32Array(3*count)
  for(let i=0,k=0;i<count;i++){
    const s=area*(i+random())/count
    while(k<areas.length-1&&areas[k]<s)k++
    const u=sqrt(random()),r=random()
    weights.set([1-u,u*(1-r),u*r],3*i)
    for(let j=0;j<3;j++)bind[3*i+j]=idx[3*k+j]
    const taper=head?1-.84*T.MathUtils.smoothstep(p.getZ(idx[3*k]),1.2,1.46):1
    data.set([length*(.38+.77*random())*taper,random()-.5,random()-.5,random()],i*4)
  }
  for(const [name,arr] of Object.entries({hairRoot:roots,hairNormal:normals,tuft:data})){
    geom.setAttribute(name,new T.InstancedBufferAttribute(arr,name==='tuft'?4:3))
    if(animated&&arr!==data)geom.attributes[name].setUsage(T.DynamicDrawUsage)
  }
  geom.instanceCount=count
  const layer=new T.Mesh(geom,hairMaterial)
  mesh.add(layer);layer.frustumCulled=false;layer.renderOrder=1
  function attach(){
    const pos=p.array,norm=n.array
    for(let i=0;i<bind.length;i+=3){
      const l=3*bind[i],m=3*bind[i+1],r=3*bind[i+2]
      const u=weights[i],w=weights[i+1],s=weights[i+2]
      for(let j=0;j<3;j++){
        roots[i+j]=pos[l+j]*u+pos[m+j]*w+pos[r+j]*s
        normals[i+j]=norm[l+j]*u+norm[m+j]*w+norm[r+j]*s
      }
    }
    geom.attributes.hairRoot.needsUpdate=geom.attributes.hairNormal.needsUpdate=true
  }
  attach()
  return attach
}
const hairMaterial=new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
  vertexShader:`
    attribute vec3 hairRoot,hairNormal;
    attribute vec4 tuft;
    varying vec4 light;
    void main(){
      vec3 N=normalize(normalMatrix*hairNormal);
      vec3 comb=vec3(.53*tuft.y,-.91,.47*tuft.z-.1);
      vec3 strand=normalize(comb+N*(.41+.49*tuft.w-dot(N,comb)));
      vec3 pos=(modelViewMatrix*vec4(hairRoot,1.)).xyz;
      pos+=position.y*strand*tuft.x;
      pos.xy+=position.x*normalize(vec2(-strand.y,strand.x)+.0001);
      gl_Position=projectionMatrix*vec4(pos,1.);
      float sun=max(0.,dot(N,vec3(.78,.54,-.32)));
      float fuzz=.44+.14*N.y+.085*tuft.y+.11*position.y;
      vec3 c=vec3(.79,.94,1.06)*fuzz+sun*vec3(.79,.53,.32);
      light=vec4(c,(.46-.32*position.y)*(.55+.45*tuft.w));
    }`,
  fragmentShader:'varying vec4 light; void main(){ gl_FragColor=light; }'
})

function foot(parent,coat,pad,claw,sign,rear){
  const hand=joint(parent)
  const mitt=form(hand,coat,0,.115,0,.172,.245,.115)
  fluff(mitt,1350,.029,110+sign+(rear?5:0))
  // The sole has a broad heel with two lobes, and five staggered toe pads.
  // +Y points to the toes, +Z is the palm normal, also while rotating.
  const heel=form(hand,pad,0,.106,.107,.105,.076,.018)
  heel.rotation.z=-sign*.11
  for(const s of [-1,1])form(hand,pad,.047*s,.151,.106,.062,.048,.017)
  for(let j=-2;j<=2;j++){
    const x=j*.059,y=.282-j*j*.0135+sign*j*.005
    const toe=form(hand,coat,x,y-.012,.009,.052,.085,.078)
    toe.rotation.z=-j*.107
    const bean=form(hand,pad,x,y,.084,.025,.037,.013)
    bean.rotation.z=-j*.15
    const tip=form(hand,claw,x*1.11,y+.074,.03,.008,.019,.009)
    tip.rotation.set(.51,0,-j*.17)
  }
  // Toe joints are fixed in palm space. Batch them by material instead
  // of drawing each toe separately in both the colour and shadow pass.
  for(const material of [coat,pad,claw]){
    const parts=hand.children.filter(m=>m!==mitt&&m.material===material)
    const geometry=mergeGeometries(parts.map(m=>{
      m.updateMatrix()
      return m.geometry.clone().applyMatrix4(m.matrix)
    }))
    hand.remove(...parts)
    const batch=object(hand,new T.Mesh(geometry,material))
    batch.castShadow=batch.receiveShadow=true
  }
  if(rear){
    hand.position.set(.43*sign,.065,.552)
    hand.rotation.set(1.1+sign*.044,sign*.125,-sign*.39,'ZXY')
    hand.scale.set(1.12,1.22,1.07)
  }
  return hand
}

function forearm(parent,coat,pad,claw,side){
  const hand=foot(parent,coat,pad,claw,side,false)
  const {mesh,shape}=volume(parent,coat,26,26)
  const shoulder=v(),elbow=v(),wrist=v(),end=v(),knuckle=v()
  const line=new T.CatmullRomCurve3([shoulder,elbow,wrist,end],false,'catmullrom',.47)
  const palm=v(),finger=v(),support=v(),angles=new T.Euler(),grip=new T.Quaternion()
  const fromWorld=new T.Matrix4(),parentRotation=new T.Quaternion()
  let refresh,rest=false
  function pose(act,meal){
    const wave=side===act.side?act.raise:act.other,hide=side===act.side?act.one:act.cover
    const lift=wave*(1-hide),arc=sin(PI*wave)*(1-hide),reach=sin(PI*hide)
    const sweep=(side===act.side?act.sweep:act.otherSweep)*lift
    const l=act.lunch
    const take=l?(side===1?l.scoop:l.cradle):0
    const pat=side===1&&l?l.pat:0
    if(rest&&lift===0&&hide===0&&!take&&!pat)return
    rest=lift===0&&hide===0&&!take&&!pat
    shoulder.set(side*.262,1.255,.012)
    elbow.set(side*(.50+.201*lift+.095*arc+.047*hide),.88+.173*lift+.119*hide,.254+.162*hide)
    wrist.set(side*(.293+.51*lift+.073*sweep+.251*arc-.091*hide+.111*reach),
      .49+.964*lift+.047*sweep+.895*hide,
      .569-.17*lift+.274*arc+.215*hide+.174*reach)
    hand.rotation.set(2.73-2.58*lift-2.54*hide,side*(.3-.37*lift+2.85*hide),
      -side*(.356-.23*lift+.395*sweep-.51*hide+.42*arc),'ZXY')
    if(take){
      const scoop=side===1?1-l.lift:0
      const toss=l.catchOpen
      // Cup the fish on the pads. Only the airborne trout somersaults.
      // Solve the wrist backwards from each contact, in the torso frame.
      grip.setFromEuler(angles.set(-1.49-1.06*scoop,0,side*(.727-.55*scoop-.24*l.align+.29*toss),'ZXY'))
      const along=side*(.136-.101*scoop+.116*toss)+(side===1?.18*smoothstep(l.t,4.24,5.14):0)
      palm.set(along,0,0).applyQuaternion(meal.quaternion).add(meal.position)
      finger.set(0,.133,side===1?.185-.024*l.centre:.203).applyQuaternion(grip)
      palm.sub(finger)
      palm.y-=.05*toss
      const arc=sin(PI*take)
      palm.z+=.119*arc
      palm.y+=.171*arc
      fromWorld.copy(parent.matrixWorld).invert()
      palm.applyMatrix4(fromWorld)
      parent.getWorldQuaternion(parentRotation).invert()
      grip.premultiply(parentRotation)
      wrist.lerp(palm,take)
      hand.quaternion.slerp(grip,take)
      support.lerpVectors(shoulder,palm,.49)
      support.x+=side*(.245-.159*scoop)
      support.y-=.22-.156*scoop
      support.z+=.067
      elbow.lerp(support,take)
    }
    if(pat){
      grip.setFromEuler(angles.set(2.81,.47,-.87,'ZXY'))
      hand.quaternion.slerp(grip,pat)
      wrist.lerp(palm.set(.269,.827-.05*l.drum,.786-.124*l.drum),pat)
      elbow.lerp(support.set(.594,.874,.362),pat)
    }
    hand.position.copy(wrist)
    knuckle.set(0,.135,0).applyQuaternion(hand.quaternion)
    end.copy(wrist).add(knuckle)
    shape(line,t=>{
      const r=(.212-.073*t+.018*sin(PI*t)-.101*smoothstep(t,.52,.84))*(.31+.69*smoothstep(t,0,.135))
      return [r,r*.963]
    })
    if(!refresh)refresh=fluff(mesh,3000,.049,935+side,true)
    else refresh()
  }
  return pose
}

export async function seatedBear(){
  const face=makeBear({portrait:true})
  await face.ready
  const root=new T.Group(),trunk=joint(root)
  const coat=new T.MeshStandardMaterial({color:0xfffaf1,roughness:.97})
  coat.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 at;\n'+s.vertexShader.replace('#include <begin_vertex>',
       '#include <begin_vertex>\n at=(modelMatrix*vec4(transformed,1.)).xyz;')
    s.fragmentShader='varying vec3 at;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      float chest=length((at-vec3(0.,1.404,.417))/vec3(.43,.244,.23));
      float occ=.37*exp(-chest*chest)+.44*(1.-smoothstep(.02,.45,at.y));
      outgoingLight*=vec3(1.)-vec3(1.,.885,.72)*occ;
      #include <opaque_fragment>`)
  }
  const pad=new T.MeshStandardMaterial({color:0x433934,roughness:.84})
  const claw=new T.MeshStandardMaterial({color:0x736458,roughness:.73})
  const shape=volume(trunk,coat,45)
  // Broad flanks taper into the chest and the thick base of the neck.
  const profile=new T.CatmullRomCurve3([[0,.01,.01],[.012,.37,.4],[.127,.55,.54],
    [.392,.585,.598],[.661,.571,.607],[.91,.509,.561],[1.125,.484,.482],
    [1.34,.422,.396],[1.557,.327,.301],[1.71,.105,.14],[1.738,.001,.001]].map(p=>v(...p)))
  const spine=new T.CatmullRomCurve3(profile.points.map(p=>v(0,p.x,-.078+.116*T.MathUtils.smoothstep(p.x,.88,1.65))))
  shape.shape(spine,(t,r)=>{
    const section=profile.getPoint(t)
    return [section.y*(1+.013*cos(3*r)),section.z*(1+.021*sin(4*r+t*2))]
  })
  fluff(shape.mesh,11500,.059,617)
  const arms=[]
  for(const side of [-1,1]){
    const hip=form(root,coat,side*.466,.332,.112,.273,.346,.477)
    hip.rotation.set(-.25,.168*side,.06*side)
    fluff(hip,2900,.046,132+side)
    foot(root,coat,pad,claw,side,true)
    arms.push(forearm(trunk,coat,pad,claw,side))
  }
  const skull=joint(trunk),scale=joint(skull)
  scale.scale.set(1.38,1.12,.984)
  scale.add(face.root)
  face.root.position.set(0,-1.033,-1.171)
  fluff(face.root.children[0],7800,.044,845,false,true)
  const lunch=provisions(root,face.root)
  return {root,pose(act){
    trunk.rotation.set(.044*act.cover-.038*act.raise,.061*act.turn,act.sway)
    trunk.scale.y=1+act.stretch*.31
    skull.position.set(.03*act.turn,1.624+.56*act.stretch,.138+.061*act.cover)
    skull.rotation.set(-act.pitch,act.turn,act.roll,'ZXY')
    face.portraitPose(act)
    face.root.updateWorldMatrix(true,false)
    const meal=lunch(act)
    for(const arm of arms)arm(act,meal)
  }}
}
