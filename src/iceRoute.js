const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x))
function ease(x){
  const v=clamp(x)
  return v*v*(3-2*v)
}

// Work in viewport heights, so the light stays on the lake when the
// photograph is cropped. Match the 1672 x 941 plate and its object-position.
export function iceCourse(w,h,u,v,tailX=.56,tailY=.925){
  const k=Math.max(w/1672,h/941),ratio=w/h
  const X=x=>((w-1672*k)*u+x*k)/w,Y=y=>((h-941*k)*v+y*k)/h
  const phone=clamp((1.28-ratio)/.84)
  const x=clamp(X(1092+63*phone),.57,.72),y=Y(563),coast=Y(578)
  const windowX=(w*x-(w-1672*k)*u)/k*1120/1672
  // The near end follows the footer. Arc out towards the open water to
  // the right of the bear, then turn back to meet the lit window.
  const rise=clamp(tailY-coast,.15,.36)
  const scale=clamp(ratio*1.12,.48,1)*Math.min(1,rise/.26)
  const arc=.064+.087*ease((.93-ratio)/.47)
  const b=4*Math.min(.087,arc*ratio,(.878-x)*ratio)*Math.min(1,rise/.25)
  const a=(clamp(tailX,.5,.725)-x)*ratio-b
  const point=d=>({x:x*w+(a*d+b)*d*h,y:(coast+d*rise)*h,
    angle:Math.atan2(-(2*a*d+b),rise),radius:(.017+.043*d)*scale*h})
  // Closest point on the projected arc, including the same parallax as the
  // ice shader. The rest of the lake stays available to walk the bear.
  function pick(nx,ny,eye=0){
    const py=ny-coast
    if(py<0||py>rise+.017)return false
    const px=(nx-x)*ratio+eye*Math.max(0,ny-.619)/2.26*ease(Math.min(nx,1-nx)/.105)
    let d=clamp(py/rise)
    for(let i=0;i<3;i++){
      const slope=2*a*d+b
      d=clamp(d+((px-(a*d+b)*d)*slope+(py-d*rise)*rise)/(slope*slope+rise*rise))
    }
    return Math.hypot(px-(a*d+b)*d,py-d*rise)<Math.max(23/h,(.021+.048*d)*scale)
  }
  return {x,y,coast,w,h,X,Y,windowX,a,b,rise,scale,point,pick}
}

// Move the sun glint faster on the near ice, then let it settle into the
// windows. The underlying ice remains visible through the entire cycle.
export function reflection(guide){
  const t=guide.head,pos=clamp(t)
  const depth=(1-pos)*(1-.37*pos)
  const power=guide.still?.42:ease((t+.035)/.13)*ease((1.06-t)/.16)
  return {depth,power:power*(1+.25*guide.focus),reach:.115+.067*depth}
}
