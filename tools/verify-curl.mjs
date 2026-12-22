import assert from 'node:assert/strict'
import {Z, R, HOUSE, DT, stone, cast, tick, tally, plan} from '../src/curlPhysics.js'

function finish(set,hit) {
  for(let i=0;i<550;i++)if(!tick(set,DT,hit))return
  assert.fail('未能在有限步内停止')
}
const shot=(spin=0)=>{
  const b=stone(0)
  cast(b,0,Z,spin)
  finish([b])
  return b
}
const straight=shot(),l=shot(-1),r=shot(1)
assert.ok(Math.abs(straight.z-Z)<.001&&straight.x===0)
assert.ok(r.x>.5&&l.x<-.5&&Math.abs(l.x+r.x)<.001)
const sent=stone(0),guard=stone(1,0,Z+.3)
cast(sent,0,Z-3)
let impacts=0
finish([sent,guard],()=>impacts++)
assert.equal(impacts,1)
assert.ok(guard.z<Z-2&&sent.z-guard.z>=2*R)
assert.deepEqual(tally([sent,guard]),[1,0])
assert.deepEqual(tally([stone(0,.4,Z),stone(1,-.4,Z)]),[0,0])
assert.deepEqual(tally([stone(0,.8,Z),stone(1,1.7,Z),stone(0,-1.6,Z),stone(0,-2.5,Z)]),[2,0])
assert.deepEqual(tally([stone(1,HOUSE+R-.001,Z)]),[0,1])
assert.deepEqual(tally([stone(1,HOUSE+R+.001,Z)]),[0,0])
const out=stone(0)
cast(out,0,-12);finish([out]);assert.ok(out.dead)
for(let i=0;i<24;i++){
  const set=[stone(1,.51,Z+.65)]
  for(let j=0;j<3;j++){
    const b=stone(0)
    cast(b,.08*i-1,Z-.5*j,(i%3)-1)
    set.push(b);finish(set)
    if(j<2){
      const a=stone(1),target=plan(set,(i%3)+1)
      assert.ok(target.every(Number.isFinite))
      set.push(a);cast(a,...target);finish(set)
    }
  }
  const [x,y]=tally(set)
  assert.ok(x*y===0&&x+y<=3)
}
console.log('冰壶测试通过。命中、旋转、碰撞、出界、计分及 24 局模拟。')
