import {finishSkull,muzzleTopology} from './expression.js'

function smooth(x,a,b){
  const u=Math.min(1,Math.max(0,(x-a)/(b-a)))
  return u*u*(3-2*u)
}

// Shape the smile only on the seated bear. Relax both contours together
// on opening the jaw, leaving the same passage used by the swimming fish.
export function portraitMuzzle(a,jaw,smile){
  const lift=1-smooth(jaw,.125,.335)
  for(let i=0;lift&&i<a.length;i+=3){
    const x=Math.abs(a[i]),y=a[i+1],z=a[i+2]
    if(z<1.22||y>1.003)continue
    const lip=lift*smooth(z,1.26,1.405)*(1-smooth(y,.803,1.003))
    const arc=smooth(x,.016,.108)*(1-smooth(x,.11,.198))
    a[i+1]+=lip*(arc*(.065+.018*smile)-.009*(1-arc))
    a[i+1]+=.036*lift*smooth(z,1.22,1.38)*(1-smooth(y,.64,.749))
    a[i]*=1+.079*lip
  }
}

// Bind once, before creating any GPU buffers. Keep this code independent
// of the renderer so that mesh tests can run against the shipped GLB.
export function bindBear(source,index){
  const size=source.length/3,shape=new Float32Array(source.length),weights=new Float32Array(size*6)
  for(let i=0;i<size;i++){
    const x=source[3*i],z=source[3*i+2],y=source[3*i+1]+.8062
    const front=z>-.273,leg=(1-smooth(y,.28,1.043))*smooth(Math.abs(x),.006,.15)*(1-smooth(z,.315,.526))
    const skull=smooth(z,.475,.634),neck=smooth(z,.252,.712)*smooth(y,.44,.856)
    const k=i*6
    weights[k]=leg
    weights[k+1]=(x>0?2:0)+(front?1:0)
    weights[k+2]=neck+(1-neck)*skull
    weights[k+3]=smooth(z,-.472,.149)
    weights[k+4]=skull+(1-skull)*smooth(y,.32,.91)
    weights[k+5]=1-smooth(y,.15,.59)
    shape[3*i]=x*(.879-.123*smooth(z,.257,.731))
    shape[3*i+1]=y*.957-.083*neck
    shape[3*i+2]=(z+.204)*1.536-leg*(front?.009:-.062)
  }
  const muzzle=muzzleTopology(shape,index)
  const smoothSeams=finishSkull(muzzle.bind,muzzle.faces,size)
  const skin=new Float32Array(muzzle.count*6)
  skin.set(weights)
  for(let i=size;i<muzzle.count;i++)skin[6*i+2]=skin[6*i+3]=skin[6*i+4]=1
  return {...muzzle,weights:skin,smoothSeams}
}
