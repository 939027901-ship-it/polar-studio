import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {charMesh} from './char.js'
import {creel,fishArc} from './supper.js'

const {PI,sin,cos}=Math
const {lerp,smoothstep}=T.MathUtils
const vec=(...args)=>new T.Vector3(...args)
const surface=(color,roughness=.84,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness})

function material(){
  const straw=surface(0xc69560)
  straw.onBeforeCompile=s=>{
    s.vertexShader='varying vec2 reed;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nreed=vec2(uv.x*36.,position.y*29.);')
    s.fragmentShader='varying vec2 reed;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 q=reed+vec2(.05*sin(reed.y*.53),.059*sin(reed.x*1.73));
      vec2 ridge=abs(fract(q)-.5);
      float warp=smoothstep(.276,.43,ridge.x);
      float weft=smoothstep(.274,.48,ridge.y);
      float crossOver=mod(floor(q.x)+floor(q.y),2.);
      float plait=mix(1.-.51*weft,1.-.47*warp,crossOver);
      float fibre=.074*sin(q.y*21.+q.x*2.)+.06*cos(q.x*2.8-q.y*1.5);
      float level=smoothstep(.15,5.,q.y)*(1.-.38*smoothstep(9.4,12.5,q.y));
      float filterSize=max(fwidth(reed.x),fwidth(reed.y));
      diffuseColor.rgb*=(.63+.57*level)*mix(plait+fibre,.85,smoothstep(.88,2.2,filterSize));
      diffuseColor.rgb*=1.-.21*step(1.,mod(floor(q.y),3.));
    `)
  }
  return straw
}

// An open creel with a dark well, braided rolled edges, a leather clasp
// and a swinging bail. Only the bail moves relative to the ice.
function basket(root){
  const bowl=new T.Group()
  root.add(bowl)
  bowl.position.set(creel.x,creel.y,creel.z)
  const leather=surface(0x56352a),rush=surface(0x986238),seam=surface(0xe6ba82)
  const buckle=surface(0xd7a96a,.37,.3),band=surface(0x284d55)
  const add=(parent,geo,mat)=>{
    const mesh=new T.Mesh(geo,mat)
    mesh.castShadow=mesh.receiveShadow=true
    parent.add(mesh);return mesh
  }
  const lathe=(points,mat)=>{
    const mesh=add(bowl,new T.LatheGeometry(points.map(p=>new T.Vector2(...p)),56),mat)
    mesh.scale.z=.8
    return mesh
  }
  lathe([[.01,.008],[.236,.008],[.273,.041],[.307,.146],[.345,.304],
    [creel.radius,.383],[.351,.424]],material())
  lathe([[.351,.424],[.314,.414],[.291,.306],[.24,.081],[0,.081]],surface(0x412a21))
  const hoop=(radius,y,r)=>new T.TorusGeometry(radius,r,8,64).rotateX(PI/2).scale(1,1,.8).translate(0,y,0)
  add(bowl,mergeGeometries([hoop(.266,.032,.02),hoop(.347,.41,.026),hoop(.342,.363,.012)]),rush)
  add(bowl,mergeGeometries([hoop(.335,.322,.019),hoop(.293,.121,.012)]),band)
  add(bowl,mergeGeometries([hoop(.35,.417,.009),hoop(.334,.295,.007),hoop(.285,.093,.006)]),seam)
  const strap=new T.BoxGeometry(.076,.17,.024).rotateX(.14).translate(.005,.336,.282)
  add(bowl,strap,leather)
  const fittings=[new T.SphereGeometry(.022,12,8).scale(1,1,.52).translate(.005,.309,.297)]
  for(const sign of [-1,1])fittings.push(new T.SphereGeometry(.034,12,8).translate(sign*.343,.384,0))
  add(bowl,mergeGeometries(fittings),buckle)
  const bail=new T.Group()
  bail.position.y=.384;bowl.add(bail)
  const arch=Array.from({length:19},(_,i)=>vec(.345*cos(PI*i/18),.439*sin(PI*i/18),0))
  const rail=(points,r)=>new T.TubeGeometry(new T.CatmullRomCurve3(points),42,r,8,false)
  add(bail,rail(arch,.019),leather)
  add(bail,rail(arch.slice(6,13),.028),rush)
  return bail
}

// A few beads leave the tail tangent to its spin. Each one is in free
// flight after separation and falls independently of the fish.
function droplets(root){
  const water=new T.MeshPhongMaterial({color:0x9ccde7,specular:0xffffff,shininess:14})
  const beads=new T.InstancedMesh(new T.SphereGeometry(1,8,6),water,6)
  beads.frustumCulled=false
  root.add(beads)
  const bead=new T.Object3D()
  return l=>{
    beads.visible=!!l?.arc
    if(!beads.visible)return
    let count=0
    for(let i=0;i<6;i++){
      const split=.067+i*.028
      const t=(l.flight-split)*.92
      if(t<=0||t>.49)continue
      const a=2*PI*split,r=.331-.021*(i%3)
      const vx=-1.41*sin(a)+.44*cos(5*i),vy=2.55-.168*i
      bead.position.set(l.lateral+r*cos(a)+vx*t,
        fishArc(split)+r*sin(a)+vy*t-5.6*t*t,.934+t*(.48+.13*i))
      const size=(.013+.005*sin(7*i))*(1-smoothstep(t,.21,.49))
      bead.scale.set(size,1.48*size,size)
      bead.rotation.z=Math.atan2(-vx,vy-11.2*t)
      bead.updateMatrix()
      beads.setMatrixAt(count++,bead.matrix)
    }
    beads.count=count
    beads.instanceMatrix.needsUpdate=true
  }
}

export function provisions(root,skull){
  const bail=basket(root)
  const spray=droplets(root)
  const motion=new T.Matrix4(),main=charMesh(motion)
  skull.add(main)
  const uniforms=main.material.uniforms
  // Three's default depth pass sees only the bind pose. Include the
  // skull-space transform so the shadow moves with the fish on the paws.
  main.castShadow=true
  main.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide})
  main.customDepthMaterial.onBeforeCompile=s=>{
    s.uniforms.motion=uniforms.motion
    s.vertexShader='uniform mat4 motion;\n'+s.vertexShader.replace('#include <begin_vertex>',
      'vec3 transformed=(motion*vec4(position,1.)).xyz;')
  }
  // A second, smaller tail remains visible inside the basket.
  const reserve=new T.Object3D()
  const small=charMesh(reserve.matrix,main.geometry)
  for(const fish of [main,small])fish.material.defines={THROUGH_GLASS:1}
  small.visible=true;root.add(small)
  reserve.position.set(creel.x-.029,.422,creel.z-.049)
  reserve.rotation.set(.04,.16,1.95)
  reserve.scale.setScalar(.739);reserve.updateMatrix()
  const fish=new T.Object3D(),mouth=new T.Matrix4(),feed=new T.Object3D()
  const head=vec(),turn=new T.Quaternion(),scale=vec()
  const holding=new T.Quaternion()
  const axis=vec(0,0,1)
  const home=vec(creel.x,.56,.385)
  const path=vec(),spin=new T.Quaternion()
  const meal={position:vec(),quaternion:holding}

  return function update(act){
    const l=act.lunch,clock=act.idleTime||0
    spray(l)
    const t=l?.t||0,interest=act.curious||0
    const twitch=(.5+.5*cos(1.72*clock))**8
    bail.rotation.x=-.5-.97*(l?.lean||0)-.11*interest
    small.material.uniforms.clock.value=clock
    small.material.uniforms.beat.value=.026+.061*twitch
    const refill=t>5.89
    main.visible=!refill||t>6.21
    const lift=l?.lift||0,centre=l?.centre||0,align=l?.align||0
    const rim=refill?l.refill:1
    const waiting=(.096*twitch+.26*interest)*(1-lift)
    uniforms.clock.value=clock
    uniforms.beat.value=(l?.beat||0)+waiting
    uniforms.gape.value=act.jaw
    uniforms.feeding.value=refill?0:smoothstep(t,4.09,4.52)
    fish.scale.setScalar(.969)
    fish.position.copy(home)
    fish.position.y-=.283*(1-rim)
    fish.position.z-=.15*(1-rim)
    fish.position.x-=.053*(1-rim)
    const rest=.302+.035*waiting+.469*(1-rim)
    fish.rotation.set(0,.105,rest,'YXZ')
    if(l&&!refill){
      // The primary paw scoops up the fish. The second joins as its
      // weight shifts to the centre. Keep the spin out of the hand rig.
      path.set(lerp(lerp(home.x,.868,lift),l.lateral,centre),
        lerp(lerp(home.y,1.083,lift),l.height,centre),
        lerp(lerp(home.z,.762,lift),.934+.145*l.show,centre))
      fish.position.copy(path)
      fish.rotation.set(.071*centre,.105-.19*centre,l.roll,'YXZ')
      if(align>0){
        // Project the real jaw axis through all four neck transforms.
        // The char shader resolves the last millimetres against the lips.
        feed.position.set(0,.683,2.084-.987*l.eat)
        feed.rotation.set(0,-PI/2,0)
        feed.updateMatrix()
        mouth.multiplyMatrices(skull.matrixWorld,feed.matrix)
        mouth.decompose(head,turn,scale)
        fish.position.lerp(head,align)
        fish.quaternion.slerp(turn,align)
        fish.scale.lerp(scale,align)
      }
      meal.position.copy(fish.position)
      holding.copy(fish.quaternion)
      if(l.arc>0){
        fish.position.y=fishArc(l.flight)
        spin.setFromAxisAngle(axis,2*PI*l.flight)
        fish.quaternion.premultiply(spin)
      }
    }
    fish.updateMatrix()
    // The same skinned body moves from the ice to both paws and on into
    // the mouth. All of its render-time deformation is in skull space.
    motion.copy(skull.matrixWorld).invert().multiply(fish.matrix)
    return meal
  }
}
