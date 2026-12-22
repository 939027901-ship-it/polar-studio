// Metres and seconds. The same fixed-step model drives the preview, opponent and live match.
export const R=.384, Z=-2.36, START=4.48, HOUSE=2.86, DT=1/100
export const dist=b=>Math.hypot(b.x,b.z-Z)
export const clamp=(v,a,b)=>Math.min(b,Math.max(a,v))
const friction=3.66
export function stone(owner,x=0,z=START){
  return {owner,x,z,vx:0,vz:0,omega:0,angle:0,dead:false}
}
export function cast(b,x,z,spin=0){
  const dx=x-b.x,dz=z-b.z,L=Math.max(.01,Math.hypot(dx,dz))
  const speed=Math.sqrt(L*2*friction)
  b.vx=dx*speed/L;b.vz=dz*speed/L;b.omega=spin*4.2
}
export function tick(set,dt=DT,hit=null){
  let rolling=false
  for(const b of set){
    if(b.dead)continue
    const speed=Math.hypot(b.vx,b.vz)
    if(speed<1e-5)continue
    rolling=true
    const v=Math.max(0,speed-friction*dt),avg=(v+speed)*.5
    const curve=b.omega*.146*dt/(1+.145*speed)
    const dx=(Math.cos(curve)*b.vx-Math.sin(curve)*b.vz)/speed
    const dz=(Math.cos(curve)*b.vz+Math.sin(curve)*b.vx)/speed
    b.x+=dx*avg*dt;b.z+=dz*avg*dt
    b.vx=dx*v;b.vz=dz*v;b.angle+=b.omega*dt
    b.omega*=.996
    if(b.z< -7.38||b.z>5.05||Math.abs(b.x)>5.16)b.dead=true
  }
  for(let i=0;i<set.length;i++){
    const a=set[i];if(a.dead)continue
    for(let j=i+1;j<set.length;j++){
      const b=set[j];if(b.dead)continue
      const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz)
      if(d>=2*R||d===0)continue
      const x=dx/d,z=dz/d,k=(R-d/2+.00002)
      a.x-=x*k;a.z-=z*k;b.x+=x*k;b.z+=z*k
      const rel=(a.vx-b.vx)*x+(a.vz-b.vz)*z
      if(rel<=0)continue
      const impulse=.954*rel
      a.vx-=x*impulse;a.vz-=z*impulse;b.vx+=x*impulse;b.vz+=z*impulse
      const tangent=(a.vx-b.vx)*z-(a.vz-b.vz)*x
      a.omega=a.omega*.3+tangent*.5;b.omega=b.omega*.3-tangent*.5
      hit?.((b.x+a.x)/2,(b.z+a.z)/2,impulse)
      rolling=true
    }
  }
  return rolling
}
export function tally(set){
  const rank=set.filter(b=>!b.dead&&dist(b)<=HOUSE+R).sort((a,b)=>dist(a)-dist(b))
  const side=rank[0]?.owner
  const edge=rank.find(b=>b.owner!==side)
  const wins=rank.filter(b=>b.owner===side&&(!edge||dist(b)<dist(edge)-.001))
  return [side===0?wins.length:0,side===1?wins.length:0]
}
export function plan(set,round){
  let best=-Infinity,aim
  const options=[]
  for(let i=0;i<15;i++){
    const a=i*2.4,r=.32+.104*i
    options.push([r*Math.cos(a),Z+r*Math.sin(a)])
  }
  for(const b of set.filter(b=>!b.owner&&!b.dead&&dist(b)<HOUSE+.3)){
    for(const extra of [1.4,3.7]){
      const z=b.z-extra
      options.push([b.x*(START-z)/(START-b.z),z])
    }
  }
  const scatter=round===1?.79:round===2?.56:.38
  for(const [x,z] of options){
    const trial=set.map(b=>({...b})),newest=stone(1)
    trial.push(newest);cast(newest,x,z)
    for(let j=0;j<320&&tick(trial);j++){}
    const [human,machine]=tally(trial)
    let value=(machine-human)*2+(newest.dead?-2:.87-.63*dist(newest))+Math.random()*.49
    if(value>best){aim=[x+(Math.random()-.5)*scatter,z+(Math.random()-.5)*scatter];best=value}
  }
  return aim
}
