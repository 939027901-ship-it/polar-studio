// Retopology for assets/ice/bear.glb. Both contours run from the animal's
// right cheek (+X), under the nose or around the throat, to its left.
// Indices use the source mesh before splitting duplicate UV coordinates.
const upper=[8679,8738,8689,8688,8734,8835,9077,9075,9294,9293,9292,9291,9065,8826,8768,8770,8772,9022,9023,9253,9508,9507,9736,9961,10208,10454,10452,10660,10659,10658,10656,10655,10839,10838]
const neck=[8679,8677,8676,8675,8990,8989,8988,8987,9227,9226,9476,9704,9938,10186,10432,10649,10835,10837,10838]
const {sin,cos,abs,PI,max,min,sqrt}=Math
const mix=(a,b,t)=>a+(b-a)*t
function ramp(v,a,b){
  const u=max(0,min(1,(v-a)/(b-a)))
  return u*u*(3-2*u)
}

// Remove the closed mandible all the way to the original cheek and throat
// edges, including the UV islands. Nothing stays behind across the gape.
function cut(position,index){
  const n=position.length/3,canonical=new Uint32Array(n),adj=new Map(),ids=new Map()
  for(let i=0;i<n;i++){
    canonical[i]=i
    if(position[3*i+2]<1.31||position[3*i+1]>.82)continue
    const key=position[3*i]+' '+position[3*i+1]+' '+position[3*i+2]
    if(!ids.has(key))ids.set(key,i)
    canonical[i]=ids.get(key)
    adj.set(canonical[i],[])
  }
  for(let i=0;i<index.length;i+=3){
    const a=canonical[index[i]],b=canonical[index[i+1]],c=canonical[index[i+2]]
    adj.get(a)?.push(b,c);adj.get(b)?.push(c,a);adj.get(c)?.push(a,b)
  }
  const rim=new Set([...upper,...neck]),patch=new Set([8996])
  for(const i of patch)for(const j of adj.get(i)||[])if(!rim.has(j))patch.add(j)
  if(patch.size!==200)throw Error('Bear mesh changed. Rebind the muzzle contours.')
  const faces=[]
  for(let i=0;i<index.length;i+=3){
    const a=index[i],b=index[i+1],c=index[i+2]
    if(!patch.has(canonical[a])&&!patch.has(canonical[b])&&!patch.has(canonical[c]))faces.push(a,b,c)
  }
  return faces
}

// Triangulate two ordered edge loops. The two ends share the original
// cheek vertices. The last row folds closed along the centre of the chin.
function join(faces,a,b,p){
  const dist=(i,j)=>{i*=3;j*=3
    return (p[i]-p[j])**2+(p[i+1]-p[j+1])**2+(p[i+2]-p[j+2])**2
  }
  let i=0,j=0
  while(i<a.length-1||j<b.length-1){
    const m=a[i],n=b[j]
    const left=j===b.length-1||i<a.length-1&&(a.length===b.length?i<=j:dist(a[i+1],n)<dist(m,b[j+1]))
    const k=left?a[++i]:b[++j]
    if(m!==n&&k!==m&&k!==n)faces.push(m,k,n)
  }
}

// Stations of the lip, in millimetres. Roll in under the whisker pads,
// round the tip under the nose, then follow the same curve on the far side.
// z, width, height of the mouth seam, underside, forward normal
const profile=[
  [1396,104,786,666,0],[1426,101,784,670,0],[1461,98,777,676,0],
  [1500,96,768,683,0],[1538,91,762,687,0],[1576,86,758,689,.04],
  [1613,78,757,693,.19],[1647,68,758,698,.39],[1676,53,760,706,.68],
  [1695,30,762,715,.92],[1701,0,763,719,1]
]
const S=30
function station(i){
  const t=1-abs(i-S)/S,ft=t*(profile.length-1),k=min(profile.length-2,Math.floor(ft)),u=ft-k
  const [z,w,y,b,f]=profile[k].map((x,j)=>{
    const end=profile[k+1][j],m=.5*(end-(profile[k-1]?.[j]??x)),n=.5*((profile[k+2]?.[j]??end)-x)
    return mix(x,end,u*u*(3-2*u))+u*(1-u)*((1-u)*m-u*n)
  })
  const h=i<S?1:-1
  return {z,w,y,b,f,h,t,side:sqrt(max(0,1-f*f)),edge:ramp(t,0,.19),front:ramp(t,.61,1)}
}

// Fair the original brow ridge and neck bulge across UV seams without
// rounding off the nose, eye sockets, or the new lip boundary.
export function finishSkull(p,faces,base){
  const vertex=new Map(),adj=new Map(),id=new Uint32Array(base)
  for(let i=0;i<base;i++){
    id[i]=i
    if(p[3*i+2]<.91)continue
    const key=p.slice(3*i,3*i+3).join(' ')
    if(!vertex.has(key))vertex.set(key,[])
    const seam=vertex.get(key)
    seam.push(i)
    const k=id[i]=seam[0]
    adj.set(k,new Set())
  }
  for(let i=0;i<faces.length;i+=3){
    const a=id[faces[i]],b=id[faces[i+1]],c=id[faces[i+2]]
    if(a==null||b==null||c==null)continue
    adj.get(a)?.add(b).add(c)
    adj.get(b)?.add(c).add(a)
    adj.get(c)?.add(a).add(b)
  }
  const rim=new Set([...upper,...neck]),shape=[]
  for(const seam of vertex.values()){
    const k=seam[0],x=abs(p[k*3]),y=p[3*k+1],z=p[3*k+2]
    if(rim.has(k)||!adj.get(k).size)continue
    const orbit=Math.hypot(x-.112,y-1.052,z-1.454)
    const brow=ramp(y,.87,1.06)*ramp(z,1.14,1.34)*(1-ramp(z,1.53,1.63))
    const neckFold=(1-ramp(y,.712,.826))*ramp(z,1.03,1.18)*(1-ramp(z,1.32,1.39))
    const amount=max(brow*ramp(orbit,.018,.06)*.73,.61*neckFold,.26*ramp(z,1.57,1.75))
    if(!amount)continue
    shape.push({seam,near:[...adj.get(k)],amount})
  }
  const prev=new Float32Array(p.length)
  for(let j=0;j<4;j++){
    prev.set(p)
    for(const {seam,near,amount} of shape){
      for(let a=0;a<3;a++){
        let sum=0
        for(const i of near)sum+=prev[i*3+a]
        const v=mix(prev[3*seam[0]+a],sum/near.length,amount)
        for(const i of seam)p[i*3+a]=v
      }
    }
  }
  const shared=Array.from(vertex.values()).filter(ids=>ids.length>1&&adj.get(ids[0]).size)
  return normals=>{
    for(const seam of shared){
      let x=0,y=0,z=0
      for(const i of seam){
        x+=normals[3*i];y+=normals[3*i+1];z+=normals[3*i+2]
      }
      const k=1/(sqrt(x*x+y*y+z*z)||1)
      for(const i of seam){normals[3*i]=x*k;normals[3*i+1]=y*k;normals[3*i+2]=z*k}
    }
  }
}

export function muzzleTopology(position,index){
  const base=position.length/3,faces=cut(position,index),rows=[],rgba=[],stations=Array.from({length:2*S+1},(_,i)=>station(i))
  let count=base
  function row(r,g,b,depth=0){
    const indices=[upper[0]]
    for(let i=1;i<2*S;i++){
      if(depth===1&&i>S){indices.push(indices[2*S-i]);continue}
      const {t,front}=stations[i]
      const pigment=depth>0||rows.length>=3&&rows.length<=11?1:ramp(t,.025,.174)
      const value=1-.19*front*(1-depth)
      rgba.push(mix(.777,r,pigment)*value,mix(.812,g,pigment)*value,mix(.844,b,pigment)*value,1)
      indices.push(count++)
    }
    indices.push(upper.at(-1))
    rows.push(indices)
  }
  // Upper fold, palate, throat, tongue, lower fold and furred chin.
  row(.718,.746,.751);row(.507,.523,.514);row(.039,.036,.033)
  row(.019,.014,.016);row(.043,.018,.024);row(.011,.004,.008)
  row(.014,.006,.007);row(.062,.021,.026);row(.161,.052,.059)
  row(.274,.085,.087);row(.14,.037,.044);row(.025,.016,.018)
  row(.022,.019,.018);row(.115,.116,.118);row(.523,.552,.557)
  const jawStart=rows.length
  for(let j=1;j<=10;j++)row(.764,.793,.798,j/10)
  const back=[upper[0]]
  for(let j=jawStart;j<rows.length;j++){
    // The back edge of each section belongs to the throat as well.
    const a=rows[j]
    a[0]=count++;back.push(a[0]);rgba.push(.79,.815,.823,1)
    a[2*S]=j===rows.length-1?a[0]:count++
    if(j!==rows.length-1)rgba.push(.79,.815,.823,1)
  }
  for(let j=rows.length-2;j>=jawStart;j--)back.push(rows[j][2*S])
  back.push(upper.at(-1))
  const bind=new Float32Array(count*3)
  bind.set(position)
  const tissue=new Float32Array(count*4)
  tissue.set(rgba,base*4)
  // All split UV vertices on the seam receive the same colour. Sampling
  // unrelated patches of the texture atlas through a join leaves dark zigzags.
  const border=new Set([...upper,...neck].map(i=>position.slice(i*3,i*3+3).join(' ')))
  for(let i=0;i<base;i++){
    const z=position[i*3+2]
    if(z<1.31||position[3*i+1]>.82||!border.has(position.slice(i*3,i*3+3).join(' ')))continue
    const x=abs(position[3*i]),k=ramp(z,1.644,1.722)*(1-ramp(x,.02,.061))
    tissue.set([.778-.59*k,.802-.61*k,.81-.62*k,1],4*i)
  }
  let wasRest=false
  function pose(act){
    const joy=act?.smile||0,lick=act?.lick||0,angle=act?.jaw||0
    if(wasRest&&!angle&&!joy&&!lick)return
    wasRest=!angle&&!joy&&!lick
    for(let i=0;i<=2*S;i++){
      const {h,t,z,w,y,b,f,side,edge,front}=stations[i]
      const raise=joy*edge*(1-ramp(t,.12,.57))
      const top=y+raise*8,spread=w+1.5*raise,mid=top-2*edge
      const cs=cos(angle),sn=sin(angle)
      // A common hinge for the skin, lower lip and floor of the mouth.
      // The commissures have zero travel. Flex the tissue in between.
      const hinge=1356,axis=792
      const put=(r,x,Y,Z,weight=0)=>{
        const k=3*rows[r][i]
        if(k<base*3||r===rows.length-1&&i>S)return
        const dy=Y-axis,dz=Z-hinge
        const flex=max(0,(Z-1396)/305)
        bind[k]=h*x*.001
        bind[k+1]=(Y+weight*((cs-1)*dy*flex-sn*(Z-1396)*1.135))*.001
        bind[k+2]=(Z+weight*((cs-1)*dz+sn*dy)*flex)*.001
      }
      const rim=(r,offset,Y,weight)=>put(r,spread+side*offset*edge,Y,z+f*offset*edge,weight)
      rim(0,3-4*front,top+(12-4*front)*edge,0)
      rim(1,2-3*front,top+4*edge,0)
      rim(2,-1-front,top+1*edge,0)
      rim(3,-5,top,0)
      // Loft a concave, closed cavity behind the lips. Leave the midline
      // clear for the fish. Even a frontal view has a continuous palate.
      const rear=1396+(z-1396)*.205,inner=spread*(1-.65*edge)
      put(4,spread*(1-.29*edge),top+9*edge,mix(z,rear,.215),0)
      put(5,inner,786+6*edge,rear,0)
      put(6,inner,mid-16*edge,rear,1)
      const tip=lick*front*edge,bowl=mid-13*edge
      put(7,spread*(1-.48*edge),bowl,mix(z,rear,.65),1)
      put(8,spread*(1-.42*edge),mid-8*edge+tip*13,mix(z,rear,.38)+tip*66,1)
      put(9,spread*(1-.34*edge),mid-4*edge+tip*55,mix(z,rear,.21)+tip*90,1)
      put(10,spread*(1-.28*edge),mid-4*edge+tip*28,mix(z,rear,.137)+tip*52,1)
      rim(11,-17,mid-7*edge,1)
      rim(12,-10,mid-2*edge,1)
      rim(13,-7,mid-6*edge,1)
      rim(14,-6,mid-10*edge,1)
      // Round from the vermilion edge under the chin to a shared keel.
      for(let j=1;j<=10;j++){
        const phi=j*PI/20,c=cos(phi),s=sin(phi)
        const lip=mid-10*edge
        const x=(spread-6*side*edge)*c
        const Y=mix(lip,b-9*edge,s)
        const Z=z-6*f*edge-(z-1396)*.092*(1-c)
        put(jawStart+j-1,x,Y,Z,1)
      }
    }
  }
  pose(null)
  join(faces,upper,rows[0],bind)
  for(let j=1;j<rows.length;j++)join(faces,rows[j-1],rows[j],bind)
  join(faces,back,neck,bind)
  return {pose,bind,faces,tissue,count}
}
