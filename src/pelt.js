import * as T from 'three'
// Each guard hair is attached by barycentric coordinates so it follows the
// original animal's shoulders, flanks and four independent gait cycles.
export function pelt(parent,g){
  const p=g.attributes.position,normal=g.attributes.normal,tri=g.index?.array
  const count=32768, vertex=i=>tri?tri[i]:i
  const all=tri?.length||p.count
  const area=new Float32Array(all/3)
  const A=new T.Vector3(),B=A.clone(),C=A.clone(),v=A.clone(),n=A.clone()
  let total=0,seed=5837
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  for(let t=0;t<all;t+=3){
    A.fromBufferAttribute(p,vertex(t));B.fromBufferAttribute(p,vertex(t+1));C.fromBufferAttribute(p,vertex(t+2))
    const h=(A.y+B.y+C.y)/3
    if(h>.072&&(A.z+B.z+C.z)/3<1.48)total+=B.sub(A).cross(C.sub(A)).length()
    area[t/3]=total
  }
  const roots=new Float32Array(count*3),anchors=new Uint16Array(count*3)
  const weights=new Float32Array(count*3),dir=new Float32Array(count*3),tone=new Float32Array(count*3)
  const grooming=new Float32Array(count*2)
  for(let i=0,k=0;i<count;i++){
    const limit=total*(i+rand())/count
    while(k<area.length-1&&area[k]<limit)k++
    const s=Math.sqrt(rand()),u=rand()
    weights.set([1-s,s*(1-u),s*u],i*3)
    v.set(0,0,0);n.set(0,0,0)
    for(let j=0;j<3;j++){
      const idx=i*3+j,a=anchors[idx]=vertex(k*3+j)
      v.addScaledVector(A.fromBufferAttribute(p,a),weights[idx])
      n.addScaledVector(B.fromBufferAttribute(normal,a),weights[idx])
    }
    n.normalize()
    const skull=T.MathUtils.smoothstep(v.z,.63,1.2)
    const cheek=T.MathUtils.smoothstep(v.z,.96,1.44)
    const short=1-.72*cheek
    const length=(.025+.05*rand())*short*(v.y<.43?.62:1.)
    grooming[2*i]=skull
    grooming[2*i+1]=short*(1-T.MathUtils.smoothstep(v.z,1.245,1.453))
    const key=n.dot(A.set(-.91,.86,-.55).normalize())
    const c=.793+key*.13+n.y*.07+(rand()-.48)*.071
    tone.set([c+.039*key,c+.036,c+.071-.047*key],i*3)
    const r=Math.sin(v.z*26+v.x*24+v.y*9)*.19
    B.set(r+(rand()-.5)*.49,-.84+rand()*.24,-.55+(rand()-.5)*.53)
    B.addScaledVector(n,-B.dot(n)+.24+rand()*.47)
    B.normalize().multiplyScalar(length).toArray(dir,i*3)
  }
  const strands=new T.InstancedBufferGeometry()
  strands.setAttribute('position',new T.Float32BufferAttribute([-.0033,0,0,.0033,0,0,0,1,0],3))
  strands.setAttribute('grooming',new T.InstancedBufferAttribute(grooming,2))
  for(const [name,arr] of Object.entries({anchor:roots,tuft:dir,shade:tone}))
    strands.setAttribute(name,new T.InstancedBufferAttribute(arr,3))
  strands.attributes.anchor.setUsage(T.DynamicDrawUsage);strands.instanceCount=count
  const m=new T.ShaderMaterial({
    side:T.DoubleSide,transparent:true,forceSinglePass:true,depthWrite:false,
    vertexShader:`attribute vec3 anchor,tuft,shade;attribute vec2 grooming;
      varying vec4 tint;uniform float wet;uniform vec4 skull;
      void main(){
        float clump=.5+.5*sin(49.*anchor.x+13.*anchor.y+39.*anchor.z);
        vec3 strand=tuft+2.*grooming.x*cross(skull.xyz,cross(skull.xyz,tuft)+skull.w*tuft);
        vec3 hair=mix(strand,.57*strand-vec3(0.,.021*clump*grooming.y,0.),wet);
        vec3 head=anchor+position.y*hair;
        vec3 eye=(modelViewMatrix*vec4(head,1.)).xyz;
        vec3 d=mat3(modelViewMatrix)*hair;
        eye.xy+=position.x*grooming.y*normalize(vec2(-d.y,d.x)+.0001);
        gl_Position=projectionMatrix*vec4(eye,1.);
        tint=vec4((shade+position.y*.068)*(1.-wet*vec3(.24,.166,.105)*clump),(.26-.19*position.y)*(1.-.51*wet)*(.5+.5*grooming.y));
      }`,
    uniforms:{hour:{value:0},wet:{value:0},skull:{value:new T.Quaternion()}},
    fragmentShader:`varying vec4 tint;uniform float hour;
      void main(){
        float n=max(0.,hour-1.);
        vec3 light=mix(vec3(1),vec3(.47,.62,.82),n)*mix(vec3(1),vec3(1.,.84,.73),hour-2.*n);
        gl_FragColor=vec4(tint.rgb*light,tint.a);
      }`
  })
  const fur=new T.Mesh(strands,m)
  const panel=document.getElementById('sun-panel')
  fur.onBeforeRender=()=>{m.uniforms.hour.value=document.body.classList.contains('playing-ice')?0:panel?.hour||0}
  fur.frustumCulled=false;fur.renderOrder=3;parent.add(fur)
  return (wet=0,rotation)=>{
    m.uniforms.wet.value=wet
    m.uniforms.skull.value.copy(rotation)
    const a=p.array
    for(let i=0;i<roots.length;i+=3){
      const x=anchors[i]*3,y=anchors[i+1]*3,z=anchors[i+2]*3
      const b=weights[i],c=weights[i+1],d=weights[i+2]
      for(let j=0;j<3;j++)roots[i+j]=a[x+j]*b+a[y+j]*c+a[z+j]*d
    }
    strands.attributes.anchor.needsUpdate=true
  }
}
