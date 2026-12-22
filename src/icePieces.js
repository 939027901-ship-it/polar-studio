import * as T from 'three'
import {paint,rng} from './art.js'
import {breakup} from './fishingMotion.js'
const {sin,cos,PI,hypot}=Math

// Clip the lake against adjacent fracture sites. The same polygon edges
// feed both the frost lines and the solid bevelled slabs, including the rim.
function fractureCells(random){
  const sites=[]
  for(const [radius,n,offset] of [[.11,3,0],[.44,8,.14],[.77,14,.22],[.96,19,.4],[1.153,27,.15]]){
    for(let i=0;i<n;i++){
      const a=(i+offset+random()*.67)*PI*2/n
      const r=radius*(1+.082*sin(a*5)+.052*cos(3*a+.74))+(random()-.5)*(radius>.8?.153:.2)
      sites.push([r*cos(a)*1.55,r*sin(a)*1.76-.052,radius])
    }
  }
  const cells=[]
  for(const [x,z,radius] of sites){
    if(radius>1)continue
    let shape=[[-4,-4],[4,-4],[4,4],[-4,4]]
    for(const [xx,zz] of sites){
      if(x===xx&&z===zz)continue
      const dx=xx-x,dz=zz-z,k=.5*(xx*xx+zz*zz-x*x-z*z)
      const next=[]
      for(let j=0;j<shape.length;j++){
        const a=shape[j],b=shape[(j+1)%shape.length]
        const da=dx*a[0]+dz*a[1]-k,db=dx*b[0]+dz*b[1]-k
        if(da<=0)next.push(a)
        if((da<=0)!==(db<=0)){
          const t=da/(da-db)
          next.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])])
        }
      }
      shape=next
    }
    if(shape.length>2)cells.push({x,z,r:radius,shape})
  }
  return cells
}
function decals(cells,random){
  function path(c,shape){
    c.moveTo(...shape[0])
    for(let i=1;i<shape.length;i++)c.lineTo(...shape[i])
    c.closePath()
  }
  const hole=paint(768,768,(c,w)=>{
    c.translate(w/2,w/2);c.scale(w/5,-w/5);c.beginPath()
    for(const {shape} of cells)path(c,shape)
    c.fillStyle=c.strokeStyle='white';c.lineWidth=.009;c.fill();c.stroke()
  })
  const cracks=paint(1536,1536,(c,w)=>{
    c.translate(w*.5,w*.5);c.scale(w/11,-w/11)
    c.lineJoin='bevel'
    function draw(thickness,alpha){
      c.globalAlpha=alpha
      for(const [width,col,delta] of [[4.8,'#97d7f436',0],[1.8,'#0a3858c9',0],[.89,'#e8fcff',-.57],[.48,'#fff',-1.4]]){
        c.save();c.lineWidth=width*thickness;c.strokeStyle=col
        c.translate(delta*thickness,delta*.67*thickness);c.stroke();c.restore()
      }
    }
    for(const {shape} of cells){
      c.beginPath();path(c,shape)
      draw(.014+.016*random(),.97)
    }
    function split(x,z,a,len,width,depth){
      const count=3+Math.ceil(len*4)
      for(let i=0;i<count;i++){
        const f=i/count,angle=a+(random()-.5)*.82+.17*sin(f*7)
        const d=len/count*(.63+random()*.82),xx=x+cos(angle)*d,zz=z+sin(angle)*d
        const thick=width*(1-.88*f)
        c.beginPath();c.moveTo(x,z);c.lineTo(xx,zz)
        draw(thick,1-f*.5)
        if(depth&&random()<.33)split(xx,zz,angle+(random()>.5?1:-1)*(.38+random()*.8),len*(.12+.33*random()),thick*.54,depth-1)
        if(random()<.41){
          c.fillStyle='#dff4ffbd';c.beginPath()
          c.moveTo(x,z);c.lineTo(xx,zz);c.lineTo(xx+thick*random()*5,zz-thick*random()*3);c.fill()
        }
        x=xx;z=zz
      }
    }
    let i=0
    for(const cell of cells.filter(c=>c.r>.9)){
      const a=Math.atan2(cell.z,cell.x),pt=cell.shape.reduce((u,v)=>hypot(...v)>hypot(...u)?v:u)
      const dominant=(i++%3===0)
      split(...pt,a+(random()-.5)*.73,(dominant?2.49:.57)+random()*1.5,dominant?.043:.024,2)
    }
  })
  return {hole,cracks}
}

// One draw for all thick plates, smaller chips and airborne spalls.
// Each piece first hinges about an outer edge, then falls or bobs back up.
export function icePieces(parent,uniforms){
  const random=rng(39851),cells=fractureCells(random)
  const {hole,cracks}=decals(cells,random)
  uniforms.mask={value:hole};uniforms.cracks={value:cracks}
  const position=[],center=[],motion=[],edge=[],index=[]
  function plate(x,z,r,shape,chip){
    const vx=x/(hypot(x,z)||1),vz=z/(hypot(x,z)||1)
    const extent=Math.max(...shape.map(([a,b])=>(a-x)*vx+(b-z)*vz))
    const h=chip?.008+extent*.49:.073+.105*random()
    const seed=random(),speed=chip?1.02+2.17*random():.37+random()*.54
    const wait=chip?.079+random()*.298:.026+Math.max(0,r-.31)*.173+random()*.088
    const base=position.length/3
    const vertex=(a,b,y,type,w)=>{
      position.push(a,y,b)
      center.push(x,z,extent,r)
      motion.push(wait,seed,speed,chip?1:0)
      edge.push(type,w)
    }
    vertex(x,z,.006,0,0)
    for(const [a,b] of shape){
      const inset=chip?.925:.946+random()*.036
      vertex(x+(a-x)*inset,z+(b-z)*inset,.006,0,1)
      vertex(a,b,-.008,1,1)
      const taper=.78+random()*.29
      vertex(x+(a-x)*taper,z+(b-z)*taper,-h*(.68+random()*.49),2,0)
    }
    for(let i=0;i<shape.length;i++){
      const a=base+1+i*3,b=base+1+((i+1)%shape.length)*3
      index.push(base,b,a,a,b,b+1,a,b+1,a+1,a+1,b+1,a+2,b+1,b+2,a+2)
      if(i>0&&i<shape.length-1)index.push(base+3,a+2,b+2)
    }
  }
  for(const cell of cells)plate(cell.x,cell.z,cell.r,cell.shape,false)
  for(let i=0;i<112;i++){
    const r=.51+random()*.84,a=2*PI*random(),x=r*cos(a),z=r*sin(a)
    const length=.011+.084*random()**3,n=i%3+3,shape=[]
    for(let j=0;j<n;j++){
      const phi=a+(j+random()*.36)*2*PI/n
      shape.push([x+cos(phi)*length,z+sin(phi)*length*.6])
    }
    plate(x,z,1,shape,true)
  }
  const g=new T.BufferGeometry()
  for(const [key,values,d] of [['position',position,3],['center',center,4],['motion',motion,4],['edge',edge,2]])
    g.setAttribute(key,new T.Float32BufferAttribute(values,d))
  g.setIndex(index)
  const material=new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:true,forceSinglePass:true,uniforms,
    vertexShader:`
    attribute vec4 center,motion;
    attribute vec2 edge;
    varying vec3 point;
    varying vec4 facet;
    varying vec2 st;
    uniform float t,calm;
    void main(){
      float dt=t-${breakup}-motion.x;
      float seed=motion.y,delay=max(dt,0.);
      float edgePiece=smoothstep(.55,.93,center.w);
      vec2 rad=normalize(center.xy),tanv=vec2(rad.y,-rad.x);
      float hinge=center.z*.83;
      float outward=dot(position.xz-center.xy,rad),side=dot(position.xz-center.xy,tanv);
      float k=smoothstep(0.,.222,dt),v=smoothstep(.22,.77,dt);
      float dx=0.,y=0.,pitch=0.,fade=1.;
      float lift=1.-calm*.74;
      if(motion.w<.5){
        pitch=lift*k*((.713+seed*.72)*(1.-v)+v*(.065+sin(t*3.6+seed*50.)*.159));
        y=k*(.044+seed*.11)*lift*(1.-v)-.19*v*(1.-edgePiece);
        y-=smoothstep(.018,.345,dt)*(1.-edgePiece)*(.34+seed*.46);
        y+=v*edgePiece*(.007+.032*seed+sin(t*4.+seed*34.)*.025);
        dx=k*(.014+seed*.046)+v*(.022+seed*.057+.029*sin(seed*21.+t*2.));
        fade=smoothstep(-.085,.038,dt)*(1.-smoothstep(7.44+seed,9.9+seed*.48,t));
      }else{
        float vy=lift*(1.17+seed*2.72);
        float hit=vy/4.905,flight=min(delay,hit),settle=clamp(delay-hit,0.,.34);
        dx=(flight+.089*(1.-exp(-settle*14.)))*motion.z;
        y=flight*(vy-4.905*flight)+.068*seed*abs(sin(settle*27.))*exp(-settle*10.);
        float spin=flight*(5.+17.*seed);
        pitch=mix(spin,3.14159*floor(spin/3.14159+.5),smoothstep(0.,.145,settle));
        hinge=0.;
        fade=smoothstep(.0,.074,dt)*(1.-smoothstep(3.18+seed,7.6+seed,t));
        fade*=1.-calm;
        y+=.008;
      }
      vec2 d=rad*(hinge+(outward-hinge)*cos(pitch)-position.y*sin(pitch)+dx)+tanv*side;
      vec3 p=vec3(center.x+d.x,y+(outward-hinge)*sin(pitch)+position.y*cos(pitch),center.y+d.y);
      if(p.z>1.42&&motion.w<.5)p.y*=1.-.85*smoothstep(3.57,4.36,t);
      point=p;
      facet=vec4(edge,seed,fade);
      vec4 projected=projectionMatrix*modelViewMatrix*vec4(position,1.);
      st=(projected.xy/projected.w*vec2(.5,-.5))+.5;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
    fragmentShader:`
    varying vec4 facet;
    varying vec3 point;
    varying vec2 st;
    uniform float night,sunset;
    uniform sampler2D icePhoto;
    uniform vec4 crop;
    float hash(vec3 a){vec3 p=fract(a*vec3(.1031,.103,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
    void main(){
      if(facet.w<.018||point.y<-.022)discard;
      vec3 n=normalize(cross(dFdx(point),dFdy(point)));
      float r=hash(floor(point*127.));
      float vein=sin(point.x*69.+point.y*17.+point.z*5.)*.5+.5;
      vec3 city=texture2D(icePhoto,st*crop.xy+crop.zw).rgb;
      vec3 top=mix(city*city,vec3(.526,.79,.936),.173+.34*facet.z);
      vec3 wall=mix(vec3(.024,.142,.261),vec3(.333,.667,.861),.29*facet.z+.124*r+.19*vein+.34*facet.y);
      vec3 c=mix(top,wall,smoothstep(.15,1.,facet.x));
      float snow=smoothstep(.951,1.015,facet.y+.035*r);
      c=mix(c,vec3(.896,.971,1.),snow*(.42+.35*vein));
      c*=.745+.129*r+.257*abs(n.y)+.16*n.x;
      c*=.56+.44*smoothstep(-.022,.023,point.y);
      c+=.613*pow(abs(dot(n,normalize(vec3(-.36,.91,.3)))),29.);
      c*=mix(vec3(1),vec3(1.,.72,.58),sunset)*mix(vec3(1),vec3(.17,.34,.55),night);
      gl_FragColor=vec4(c,facet.w);
      #include <colorspace_fragment>
    }`})
  const floes=new T.Mesh(g,material)
  floes.frustumCulled=false;floes.renderOrder=3
  parent.add(floes)
  return floes
}
