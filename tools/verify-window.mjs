import assert from 'node:assert/strict'
import {floe,seatYaw,onFloe,onBasket,visitPose,floeVisit,waveBack} from '../src/floe.js'
import {creel,fishArc,lunchPose,offerEnd,catchEnd,mealEnd} from '../src/supper.js'
import {sensor,sensorScale} from '../src/optics.js'

const {PI,abs,sin,cos}=Math
const {x,y,unit}=floe
assert.ok(onFloe(x,y-unit))
assert.ok(onFloe(x+unit,y-1.55*unit))
assert.ok(!onFloe(.407*1672,.426*941))
assert.ok(!onFloe(x,floe.water))
assert.ok(onBasket(x+creel.x*unit,y-creel.rim*unit))
assert.ok(!onBasket(x+.45*unit,y-.41*unit))
assert.ok(!onBasket(x+creel.x*unit,floe.water))
assert.ok(!onBasket(.407*1672,.426*941))
// Invert the displayed camera pose, including cylindrical compression.
for(const yaw of [-34.85,-54.5,-63,seatYaw-10,seatYaw,seatYaw+360]){
  const a=(yaw+63)*PI/180,u=(x-836)/920
  const z=cos(a)+u*sin(a),s=(u*cos(a)-sin(a))/z
  const sc=sensorScale(s),h=(y-unit-470.5)/920/z
  const [cx,cy]=sensor(s*sc,h*Math.pow(sc,.48))
  const depth=cos(a)-cx*sin(a)
  assert.ok(onFloe(836+(cx*cos(a)+sin(a))*920/depth,470.5+cy*920/depth))
}
for(const fps of [12,30,60,120]){
  const visit=floeVisit(),dt=1/fps
  const run=(seconds,visible=true,still=false)=>{
    let pose
    for(let i=0;i<Math.round(seconds*fps);i++){
      pose=visit.advance(dt,visible,false,0,0,still)
      if(visible)assert.ok(Object.values(pose).every(Number.isFinite))
    }
    return pose
  }
  const hello=run(1.6)
  assert.equal(hello.raise,1)
  visit.greet()
  const cover=run(1)
  assert.equal(cover.cover,1)
  assert.equal(cover.one,1)
  const peek=run(.78)
  assert.ok(peek.blink<.01&&peek.one===0&&peek.cover>.88&&peek.raise===0)
  assert.ok(run(.62).smile>.9)
  run(1.3);visit.greet()
  const again=run(1.24)
  assert.ok(again.raise===1&&again.side===-hello.side)
  run(2.5);visit.greet()
  const reply=run(1.1)
  assert.ok(reply.raise===1&&reply.other===1)
  assert.equal(run(1.1,false),null)
  assert.equal(run(1.6).side,-hello.side)
  const still=run(.25,true,true)
  assert.deepEqual(still,run(2,true,true))
  visit.greet()
  assert.notDeepEqual(still,run(.5,true,true))
}
const gesture=(path,dt=.14,active=true,offset=0)=>{
  const scan=waveBack()
  return path.some((x,i)=>scan(i*dt,x,offset,active))
}
assert.ok(gesture([-1,1,-1,1]))
assert.ok(!gesture([-2,-1,0,1,2]))
assert.ok(!gesture([0,.1,-.18,.2,-.22,.11]))
assert.ok(!gesture([-1,1,-1,1],.8))
assert.ok(!gesture([-1,1,-1,1],.1,false))
assert.ok(!gesture([-1,1,-1,1],.1,true,2.2))
const interactive=floeVisit()
for(const x of [-1,1,-1,1])interactive.advance(.14,true,true,x,0,false)
assert.equal(interactive.advance(1,true,true,0,0,false).other,1)
const swings=Array.from({length:60},(_,i)=>visitPose(1,1+i/48,10,1,0,0).sweep)
assert.ok(Math.max(...swings)>.9&&Math.min(...swings)<-.9)
const poseAt=(t,trick=true)=>lunchPose(visitPose(0,10,10,1,0,0),t,trick)
// No position step at launch or landing, or where the extra trick joins
// the ordinary dinner. Leave room for the rotating tail above the head.
for(const [time,flight] of [[.55,0],[1.47,1]]){
  const pose=poseAt(offerEnd+time)
  assert.ok(abs(pose.lunch.height-fishArc(flight))<1e-6)
  assert.ok(pose.lunch.cradle===1&&pose.lunch.scoop===1)
}
for(const key of ['turn','roll','pitch','sway','stretch','jaw','blink','smile']){
  const base=poseAt(offerEnd,false)[key]
  for(const t of [offerEnd,catchEnd])assert.ok(abs(poseAt(t)[key]-base)<1e-7)
}
for(let i=0;i<=120;i++){
  const f=i/120
  assert.ok(fishArc(f)+.43*abs(sin(2*PI*f))+.11<floe.top)
}
for(const fps of [12,30,60,120]){
  const dt=1/fps
  const sample=(visitor,seconds,steady=true)=>{
    let pose
    for(let i=0;i<Math.round(seconds*fps);i++){
      pose=visitor.advance(dt,true,false,0,0,false,false,steady)
      if(pose.lunch)assert.ok(Object.values(pose.lunch).every(Number.isFinite))
    }
    return pose
  }
  const quiet=floeVisit()
  assert.ok(!sample(quiet,7,false).lunch) // never auto-feed during a tour
  quiet.greet()
  assert.equal(sample(quiet,1).cover,1)
  assert.ok(!sample(quiet,7.4).lunch)
  assert.ok(sample(quiet,1.5).lunch.lean>.9)
  const held=sample(quiet,2.67).lunch
  assert.ok(held.show>.9&&held.arc===0)
  assert.ok(sample(quiet,2.42).lunch.eat>.05)
  assert.ok(!sample(quiet,5).lunch)
  for(let i=0;i<18;i++)assert.ok(!sample(quiet,.5).lunch)
  const visitor=floeVisit()
  sample(visitor,1.18)
  visitor.feed()
  const reach=sample(visitor,1)
  assert.ok(reach.lunch.scoop>.93&&reach.raise===0)
  const offer=sample(visitor,1.76)
  assert.ok(offer.smile>.95&&offer.lunch.cradle===1)
  visitor.greet()
  const toss=sample(visitor,1.98)
  assert.ok(toss.lunch.arc>.93&&toss.pitch>.78)
  const catchFish=sample(visitor,.66)
  assert.ok(catchFish.lunch.arc===0&&catchFish.lunch.height<1)
  const bite=sample(visitor,1.61)
  assert.ok(bite.lunch.align===1&&bite.jaw>.3&&bite.lunch.eat>.15)
  visitor.greet() // a late tap waits for the last bite
  assert.equal(sample(visitor,1).lunch.eat,1)
  const happy=sample(visitor,1.28)
  assert.ok(happy.smile>.85&&happy.lunch.pat>.95&&happy.lick>.88)
  const thanks=sample(visitor,2.12)
  assert.ok(!thanks.lunch&&thanks.other>.95&&thanks.raise>.95)
  visitor.feed()
  assert.ok(sample(visitor,4.67).lunch.arc>.96)
  for(let i=0;i<fps;i++)visitor.advance(dt,false,false,0,0,false)
  const back=sample(visitor,1.55)
  assert.ok(!back.lunch&&back.raise===1)
}
const waveForFish=floeVisit()
waveForFish.feed()
for(let i=0;i<28;i++)waveForFish.advance(.1,true,false,0,0,false)
for(const x of [-1,1,-1,1])waveForFish.advance(.13,true,true,x,0,false)
let peak=0
for(let i=0;i<20;i++)peak=Math.max(peak,waveForFish.advance(.1,true,false,0,0,false).lunch.arc)
assert.ok(peak>.96)
const still=floeVisit(),freeze=()=>still.advance(.1,true,false,0,0,true)
still.feed()
const offer=freeze()
assert.ok(offer.lunch.show>.95)
assert.deepEqual(offer,freeze())
still.feed()
assert.equal(freeze().lunch.pat,1)
console.log('Window verified: projection, wave, peekaboo, basket, toss, catch, dinner, late replies, return visits and reduced motion.')
