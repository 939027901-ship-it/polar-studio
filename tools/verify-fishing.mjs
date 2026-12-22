import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {bindBear,portraitMuzzle} from '../src/bearRig.js'
import {lunchPose} from '../src/supper.js'
import {visitPose} from '../src/floe.js'
import {catchPose,strike,breakup,dive,surface,release,bite,swallowed,duration} from '../src/fishingMotion.js'

const close=(a,b)=>assert.ok(Math.abs(a-b)<.0001,a+' should equal '+b)
const {sin,cos,abs}=Math
for(const side of [-1,1])for(const heading of [.16,.75,1.14]){
  const pose=(time,still=false)=>catchPose(time,side*1.3,heading*side,side,still)
  for(const time of [0,strike,breakup,duration])close(pose(time).y,0)
  assert.ok(pose(.6).y>.8&&pose(.6,true).y<.5)
  close(pose(dive).y,-4.9*(dive-breakup)**2)
  assert.ok(pose(2.52).y<-2.4&&pose(surface).y<-1.6)
  assert.ok(pose(3.5).y<-.7&&pose(4.7).advance>.5&&pose(5.65).advance>1.2&&pose(7.2).advance>2.65)
  assert.ok(pose(4.2).limb(true,side)[5]<pose(4.2).limb(true,-side)[5])
  const jawHeight=p=>p.y+1.095*((1.022+p.raise-.327*cos(p.tilt)+.86*sin(p.tilt))*
    cos(p.pitch)*(1-p.squat)-(.802+.86*cos(p.tilt)+.327*sin(p.tilt))*sin(p.pitch))
  // The catch stays above the surface between the first breath and pull-up.
  for(let i=340;i<604;i++)assert.ok(jawHeight(pose(i/100))>.22)
  // Both paws stay on the shelf and don't skate forwards as the chest rises.
  for(let i=443;i<498;i++){
    const p=pose(i/100)
    for(const sign of [-1,1]){
      const [,up,reach,,,plant]=p.limb(true,sign)
      const y=up*(1-p.squat)+sign*.292*sin(p.lean),z=.55+reach
      close(plant,1)
      close(p.y+1.095*(y*cos(p.pitch)-z*sin(p.pitch)),.008)
      close(p.advance+1.095*(z*cos(p.pitch)+y*sin(p.pitch)),sign===side?1.9:1.829)
    }
  }
  close(pose(strike).jaw,0)
  close(pose(breakup).jaw,0)
  assert.ok(pose(release).held&&pose(bite).jaw>.55&&pose(bite).tilt>.87)
  assert.ok(pose(bite).jaw>pose(7).jaw&&pose(swallowed).jaw>0)
  assert.ok(abs(pose(bite).look+pose(bite).yaw)>.68)
  assert.ok(pose(bite+.15).jaw<pose(bite).jaw&&pose(bite+.55).jaw<pose(bite+.43).jaw)
  assert.ok(pose(swallowed-.01).held&&!pose(swallowed).held)
  assert.ok(pose(9.52).jaw<pose(9.4).jaw&&pose(9.87).jaw<pose(9.75).jaw)
  assert.ok(pose(10.12).gulp>.99&&pose(10.52).blink>.9&&pose(10.52).smile>.99)
  for(const field of ['pitch','squat','wet','lean','air','control','jaw','blink','gulp','smile','chew'])close(pose(duration)[field],0)
  close(pose(duration).contact,1)
  for(const still of [false,true]){
    let prev=pose(0,still)
    for(let i=1;i<=Math.round(duration*120);i++){
      const t=i/120,k=pose(t,still)
      for(const x of [...Object.values(k).filter(v=>typeof v==='number'),...k.limb(true,1),...k.limb(false,-1)])assert.ok(Number.isFinite(x))
      assert.ok(k.advance>=prev.advance&&k.feed>=prev.feed&&abs(k.y-prev.y)<.056&&abs(k.yaw-prev.yaw)<.042)
      assert.equal(k.held,t>=2.33&&t<swallowed)
      assert.ok(!('zoom' in k)&&k.jaw<.6)
      prev=k
    }
  }
}
console.log('Ice sequence OK: impact, immersion, paw anchors, resurfacing, toss, bites, swallow, smile, reset and reduced motion')

// Use the actual indexed GLB. The mouth must belong to the same closed
// surface as the coat, with no second jaw under it or gaps at UV seams.
const glb=readFileSync(new URL('../assets/ice/bear.glb',import.meta.url))
const length=glb.readUInt32LE(12),asset=JSON.parse(glb.subarray(20,20+length))
const mesh=asset.meshes[0].primitives[0]
function attribute(id,Type,size){
  const a=asset.accessors[id],view=asset.bufferViews[a.bufferView]
  const offset=glb.byteOffset+28+length+(view.byteOffset||0)+(a.byteOffset||0)
  return new Type(glb.buffer,offset,size*a.count)
}
const source=attribute(mesh.attributes.POSITION,Float32Array,3)
const {bind,faces,pose}=bindBear(source,attribute(mesh.indices,Uint32Array,1))
const neutral=bind.slice(),ids=new Map(),edges=new Map(),jaw=[]
function vertex(i){
  const key=bind.slice(i*3,i*3+3).join('/')
  if(!ids.has(key))ids.set(key,i)
  return ids.get(key)
}
for(let k=0;k<faces.length;k+=3){
  const tri=faces.slice(k,k+3),vertices=tri.map(vertex)
  if(tri.some(i=>bind[3*i+2]>1.22&&bind[3*i+1]<.88))jaw.push({tri,moving:tri.some(i=>i>=source.length/3)})
  for(let j=0;j<3;j++){
    const a=vertices[j],b=vertices[(j+1)%3]
    const key=Math.min(a,b)+'/'+Math.max(a,b)
    const pair=edges.get(key)||[]
    pair.push(Math.sign(a-b));edges.set(key,pair)
  }
}
for(const [edge,pair] of edges)assert.ok(pair.length===2&&pair[0]===-pair[1]&&pair[0]!==0,'open or folded edge '+edge)

// Segment/triangle intersection on non-neighbouring faces. Shared edges
// and contacts at a vertex are intentional. Reject a surface passing through
// another even if it would only show from below the snout.
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
function pierces(points,[p,q,r]){
  const e=sub(q,p),f=sub(r,p)
  for(let i=0;i<3;i++){
    const dir=sub(points[(i+1)%3],points[i]),h=cross(dir,f),det=dot(e,h)
    if(abs(det)<1e-13)continue
    const v=sub(points[i],p),u=dot(v,h)/det
    if(u<0||u>1)continue
    const n=cross(v,e),w=dot(dir,n)/det
    if(w<0||u+w>1)continue
    const t=dot(f,n)/det
    if(t>1e-5&&t<1-1e-5)return true
  }
  return false
}
function checkPose(t,windowPose){
  pose(windowPose||catchPose(t,1.3,1.14,1))
  const vertices=windowPose?bind.slice():bind
  if(windowPose)portraitMuzzle(vertices,windowPose.jaw,windowPose.smile)
  for(const a of jaw){
    const [p,q,r]=a.v=a.tri.map(i=>vertices.subarray(3*i,3*i+3))
    a.min=[0,1,2].map(i=>Math.min(p[i],q[i],r[i]))
    a.max=[0,1,2].map(i=>Math.max(p[i],q[i],r[i]))
  }
  jaw.sort((a,b)=>a.min[2]-b.min[2])
  for(let i=0;i<jaw.length;i++)for(let j=i+1;j<jaw.length;j++){
    const a=jaw[i],b=jaw[j]
    if(b.min[2]>a.max[2])break
    if(!a.moving&&!b.moving||a.max[0]<b.min[0]||a.max[1]<b.min[1]||a.min[0]>b.max[0]||a.min[1]>b.max[1])continue
    if(a.tri.some(v=>b.tri.includes(v)))continue
    if(pierces(a.v,b.v)||pierces(b.v,a.v))assert.fail('muzzle intersection at '+t+'s, '+a.tri+' and '+b.tri)
  }
}
for(const t of [strike,breakup,3.4,release,bite,8.42,8.81,swallowed,9.53,10.12,10.52,10.74,10.88,11.04,duration])checkPose(t)
assert.deepEqual(bind,neutral)
for(const t of [0,1.61,2.76,3.62,4.16,4.63,5.29,6.18,6.53,6.77,6.96,7.24,7.54,7.82,7.97,8.51,9.05,9.17,9.28,9.85]){
  checkPose('window '+t,lunchPose(visitPose(0,10,10,1,0,0),t,true))
}
console.log('Bear GLB OK: closed mouth topology, no jaw, lip or tongue crossings at lake and window key poses')
