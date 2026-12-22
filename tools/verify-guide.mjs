import assert from 'node:assert/strict'
import {iceCourse,reflection} from '../src/iceRoute.js'

const views=[[320,660],[390,844],[430,932],[667,375],[768,1024],[1280,1012],
  [1366,768],[1440,900],[1920,1000],[2560,1440],[2560,1080],[3840,2160]]
for(const [w,h] of views){
  const wide=w/h,phone=w<=700
  const u=phone?.71:wide>=1.82&&wide<2?.5:.56
  const v=phone?.5:wide>=2?.65:wide>=1.82?.02:.5
  const tailX=.5+Math.max(62,w*.044)/w
  const tailY=1-(h<550?45:phone?107:Math.max(65,h*.081))/h
  const route=iceCourse(w,h,u,v,tailX,tailY)
  const {x,y,point,coast,pick}=route
  assert.ok(x>.55&&x<.8&&y<coast)
  assert.ok(Math.abs(point(0).x/w-x)<1e-6)
  assert.ok(Math.abs(point(1).x/w-tailX)<1e-6)
  assert.ok(point(1).radius>point(.25).radius)
  assert.ok(point(.48).x/w>x)
  for(let i=1;i<100;i++){
    const p=point(i/100),ny=p.y/h
    assert.ok(p.x+p.radius<w&&ny>coast&&ny<1)
    for(const eye of [-.164,0,.164]){
      const nx=(p.x-eye*Math.max(0,p.y-.619*h)/2.26)/w
      assert.ok(pick(nx,ny,eye),[w,h,i,eye])
      assert.ok(!pick(.14,ny,eye),'Open ice must remain available to the bear.')
    }
  }
  assert.ok(!pick(x,y),'The glass is covered by the native link.')
  assert.ok(!pick(.5,.99))
}
let last=1
for(let i=0;i<=120;i++){
  const {depth,power,reach}=reflection({head:i/100,focus:0,still:false})
  assert.ok(depth<=last&&depth>=0&&power>=0&&reach>0)
  last=depth
}
assert.equal(last,0)
assert.ok(reflection({head:.48,focus:0,still:true}).power>0)
console.log('Ice guide passed: '+views.length+' crops, three camera positions, hit zones, motion and still frame.')
