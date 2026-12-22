import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'



export const PI = Math.PI, TAU = 2*PI
export const group = (p,x=0,y=0,z=0) => put(p,new T.Group(),x,y,z)
export function put(p,obj,x=0,y=0,z=0) {
  p.add(obj)
  obj.position.set(x,y,z)
  return obj
}
const mats = new Map()
export function mat(c) {
  if (c?.isMaterial) return c
  if (!mats.has(c)) mats.set(c, new T.MeshStandardMaterial({color:c,roughness:.79}))
  return mats.get(c)
}
export const flat = (color, opt={}) => new T.MeshBasicMaterial({color,...opt})
export const mesh = (p,g,m,x,y,z) => put(p,new T.Mesh(g,mat(m)),x,y,z)
export const box=(p,w,h,d,m,x,y,z,r=0)=>mesh(p,r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d),m,x,y,z)
export const quad=(p,w,h,m,x,y,z)=>mesh(p,new T.PlaneGeometry(w,h),m,x,y,z)
export const ball=(p,w,h,d,m,x,y,z)=>{
  const o=mesh(p,new T.SphereGeometry(1,32,20),m,x,y,z)
  o.scale.set(w,h,d)
  return o
}
export const cyl=(p,top,bottom,h,m,x,y,z)=>mesh(p,new T.CylinderGeometry(top,bottom,h,40),m,x,y,z)
export function tube(p,points,r,c) {
  const line=new T.CatmullRomCurve3(points.map(pos=>new T.Vector3(...pos)))
  return mesh(p,new T.TubeGeometry(line,40,r,8,false),c,0,0,0)
}
export function rng(seed) {
  return ()=> (seed=(seed*16807)%2147483647)/2147483647
}
export function paint(w,h,draw) {
  const a=document.createElement('canvas')
  a.width=w;a.height=h
  draw(a.getContext('2d'),w,h)
  let t=new T.CanvasTexture(a)
  t.colorSpace=T.SRGBColorSpace
  t.anisotropy=4
  return t
}
export function surface(w,h,draw) {return flat(0xffffff,{map:paint(w,h,draw),transparent:true,depthWrite:false})}
export function arch(r,h) {
  const path=new T.Shape()
  path.moveTo(-r,0);path.lineTo(r,0);path.lineTo(r,h);path.absarc(0,h,r,0,PI,false);path.lineTo(-r,0)
  return path
}
export function frame(p,r,h,w,d,c,x,y,z) {
  const path=arch(r+w,h)
  path.lineTo(-r,0);path.lineTo(-r,h);path.absarc(0,h,r,PI,0,true);path.lineTo(r,0);path.lineTo(r+w,0)
  return mesh(p,new T.ExtrudeGeometry(path,{depth:d,curveSegments:36,bevelEnabled:false}),c,x,y,z)
}
export function glow(p,x,y,z,size,color,intensity=1){
  const map=paint(128,128,c=>{
    let f=c.createRadialGradient(64,64,0,64,64,64)
    f.addColorStop(0,'#fff');f.addColorStop(.1,'#fffc');f.addColorStop(.32,'#fff4');f.addColorStop(1,'#fff0')
    c.fillStyle=f;c.fillRect(0,0,128,128)
  })
  const b=put(p,new T.Sprite(new T.SpriteMaterial({map,color,transparent:true,opacity:intensity,depthWrite:false,blending:T.AdditiveBlending})),x,y,z)
  b.scale.setScalar(size)
  return b
}
const shadowMat=surface(128,128,c=>{
  const f=c.createRadialGradient(64,64,1,64,64,64)
  f.addColorStop(0,'#100800bf');f.addColorStop(.45,'#17060064');f.addColorStop(1,'#0000')
  c.fillStyle=f;c.fillRect(0,0,128,128)
})
export function shade(p,x,z,w,d,y=.008){
  const obj=quad(p,w,d,shadowMat,x,y,z)
  obj.rotation.x=-PI/2
  return obj
}
export function sun(c,x,y,r,n,color,twist=0.6) {
  c.save();c.translate(x,y);c.fillStyle=color
  c.beginPath();c.arc(0,0,r*.4,0,TAU);c.fill()
  for(let i=0;i<n;i++){
    c.rotate(TAU/n);c.beginPath();c.moveTo(-r/n*1.6,r*.32)
    c.bezierCurveTo(-r*twist*.5,r*.56,r*.12,r*.75,0,r)
    c.bezierCurveTo(r*.26,r*.74,-r*twist*.15,r*.68,r/n*1.6,r*.32);c.fill()
  }
  c.restore()
}
