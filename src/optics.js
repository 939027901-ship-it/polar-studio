// Partial cylindrical compression limits the stretch at wide horizontal
// angles without leaning verticals. The marks and picks use the same inverse.
const k=.36
export const sensorScale=x=>1/(1+k*(Math.hypot(1,x)-1))
export function sensor(px,py,active=true){
 if(!active)return [px,py]
 let x=px
 for(let i=0;i<5;i++)x=px/sensorScale(x)
 return [x,py/Math.pow(sensorScale(x),.48)]
}
export const gate=`
vec2 gate(vec2 q,float z){
  float s=1./(1.+.36*(length(vec2(q.x,z))/max(z,.001)-1.));
  return q*vec2(s,pow(s,.48));
}
`
