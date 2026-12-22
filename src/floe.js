import {creel,lunchPose,mealEnd,catchEnd,offerEnd} from './supper.js'
// Registration on the west photograph, in the same 1672 x 941 space as
// the telescope. The seat is on top of the shelf, above its waterline.
export const floe={x:934,y:565,water:584,unit:66,viewWidth:3.25,viewHeight:3.09375,top:2.81}
const {max,min,cos,sin,PI,exp}=Math
const clamp=x=>min(1,max(0,x))
const ease=(x,a,b)=>{const u=clamp((x-a)/(b-a));return u*u*(3-2*u)}
const envelope=(t,a,b,c,d)=>ease(t,a,b)*(1-ease(t,c,d))
const pulse=(t,a,b,c)=>envelope(t,a,b,b,c)
export const seatYaw=-63+Math.atan((floe.x-836)/920)*180/PI
export function onBasket(x,y){
  const u=(x-floe.x)/floe.unit-creel.x,v=(floe.y-y)/floe.unit-.337
  return Math.abs(u)<.425&&Math.abs(v)<.468
}

export function onFloe(x,y){
  const u=(x-floe.x)/floe.unit,v=(floe.y-y)/floe.unit
  return (u/.88)**2+((v-.97)/1.17)**2<1 ||
    ((Math.abs(u)-.84)/.42)**2+((v-1.46)/.57)**2<1
}

// One clock for the paws, spine, expression and the corresponding reflection.
// A greeting is prompted by meeting the visitor, never by a perpetual loop.
export function visitPose(time,wave,peek,side,x,y,still=false,reply=10){
  const cover=envelope(peek,.08,.79,1.81,2.22)
  const one=envelope(peek,.13,.82,1.18,1.62)
  const peekOut=pulse(peek,1.17,1.66,2.08)
  const reveal=pulse(peek,1.87,2.28,2.89)
  const surprised=pulse(peek,0,.16,.44)
  const chuckle=envelope(peek,2.07,2.26,2.66,3.04)
  const snuggle=cover*(1-.47*peekOut)
  // Let a responding paw travel directly to the cheek, then retire the
  // greeting. Otherwise a mid-wave tap lifts it again during the reveal.
  const free=1-envelope(peek,.52,.82,2.23,2.46)
  const cheer=envelope(reply,.19,.74,2.16,2.83)
  const other=envelope(reply,.32,.83,2.04,2.68)*free
  const raise=max(envelope(wave,.36,1.04,2.58,3.26),cheer)*free
  const waveBeat=envelope(wave,.85,1.18,2.25,2.65)
  const beat=envelope(reply,.62,.91,1.95,2.23)
  const answer=sin((reply-.77)*8.64)*beat
  const sweep=(sin((wave-1.06)*7.82)*waveBeat*(1-cheer)+answer)*(1-envelope(peek,0,.32,2.23,2.46))
  const nod=pulse(reply,2.15,2.47,2.97)*free
  const tilt=pulse(wave,0,.4,.92)*(1-cheer)
  const joy=max(raise*(1-cover),reveal,chuckle)
  const bob=sin(time*2.03)*.013+chuckle*.033*sin(19.4*peek)
  const blink=max(.89*nod,pulse(time%5.7,2.85,2.935,3.075),pulse(time%8.23,5.23,5.31,5.49),
    envelope(peek,.52,.68,1.27,1.5),.78*chuckle,pulse(wave,2.98,3.09,3.22))
  const sniff=still?0:pulse(time%9.67,5,5.65,6.3)
  return {
    side,raise,sweep,other,otherSweep:sin((reply-.88)*8.64)*beat,cover,one,peekOut,reveal,blink,
    sway:side*(-.059*(raise-other)+.014*sweep-.11*peekOut)+.014*sin(time*.95),
    stretch:bob+.047*raise-.13*snuggle+.062*reveal+.03*sniff+.027*surprised+.031*other-.063*nod,
    turn:(.19*x+.068*sin(time*.93)+side*(.12*tilt-.05*raise))*(1-cover),
    pitch:.303-.049*y+.017*cos(time*1.71)+.09*sniff-.123*snuggle+.063*reveal+.034*joy-.07*tilt-.17*nod,
    roll:side*(.24*tilt+.128*raise-.043*sweep-.22*peekOut+.135*reveal)+.046*sin(time*1.4)-x*.061,
    jaw:.005+.073*joy+.09*surprised+.042*chuckle*(.5+.5*cos(19.4*peek)),
    smile:joy,breath:still?0:max(pulse(wave,2.31,2.65,3.62),pulse(peek,2.4,2.85,3.61),pulse(time%9.67,5.73,6.09,6.91))
  }
}

// Count deliberate changes of direction near the window, in bear-sized
// units rather than screen pixels. Passing across the pane once is not a wave.
export function waveBack(){
  let edge=0,direction=0,beats=0,last=-10
  return (t,x,y,active)=>{
    if(!active||Math.abs(x)>3.2||Math.abs(y)>1.85){last=-10;return false}
    if(t-last>.66){edge=x;direction=beats=0;last=t;return false}
    const distance=x-edge
    if(direction*distance>0){edge=x;return false}
    if(Math.abs(distance)<.73)return false
    edge=x;direction=Math.sign(distance);last=t
    if(++beats<3)return false
    last=-10
    return true
  }
}

export function floeVisit(){
  let t=0,wave=10,peek=10,reply=10,side=1,visits=0,answers=0,away=5,onScreen=false
  let x=0,y=0,watching=false,stillPose=0,respond=false
  const gesture=waveBack()
  let meal=-1,meals=0,trick=false,requested=false,quiet=0,curious=0,replyLater=false
  return {
    greet(){respond=true},
    feed(){requested=true},
    leave(){
      if(onScreen)away=0
      onScreen=false;respond=requested=watching=false;quiet=0;gesture(t,0,0,false)
    },
    advance(dt,visible,attention,px,py,still,overBasket=false,settled=false){
      if(!visible){
        this.leave();away+=dt
        return null
      }
      if(!onScreen&&away>.85){
        side=(visits++%2)?-1:1
        wave=-.23;peek=reply=10;stillPose=answers=0;meal=-1;replyLater=false;curious=0
      }
      onScreen=true;away=0
      const near=Math.abs(px)<1.3&&Math.abs(py)<1.35&&attention&&!overBasket
      if(still){
        if(requested)stillPose=stillPose===3?4:3
        else if(respond)stillPose=(stillPose+1)%3
        respond=requested=false
        const pose=visitPose(0,stillPose===0?1.28:10,stillPose===1?1.52:10,side,0,0,true)
        return stillPose>2?lunchPose(pose,stillPose===3?2.76:7.51,false):pose
      }
      const mix=1-exp(-dt*4.8)
      x+=(attention?Math.tanh(px*.56)-x:-x)*mix
      y+=(attention?Math.tanh(py*.57)-y:-y)*mix
      t+=dt;wave+=dt;peek+=dt;reply+=dt
      const waved=gesture(t,px,py,attention&&peek>3&&reply>4&&(meal<0||meal>=1.76&&meal<offerEnd))
      if(meal>=0){
        if(meal<offerEnd){
          if(respond||requested||waved)trick=true
        }else if(respond)replyLater=true
        requested=respond=false
        // Wait for a response while offering the fish, but launch promptly
        // as soon as the visitor taps or waves. Never interrupt a swallow.
        meal+=dt*(!trick&&meal>=2.52&&meal<3.37?.45:1)
        if(meal>=mealEnd+(trick?catchEnd-offerEnd:0)){
          meal=-1;wave=peek=10;reply=replyLater?0:10;replyLater=false
        }
      }
      // Let a first-time visitor discover the basket even without clicking.
      // Touring past the window, dragging, and playing peekaboo take priority.
      quiet=settled&&!respond&&!waved&&peek>3.5&&reply>3.4&&!(near&&!watching)?quiet+dt:0
      if(meal<0&&(requested||(!meals&&quiet>5.3&&wave>3.65))){
        trick=meals++%2===1
        meal=0;requested=respond=false
        gesture(t,0,0,false)
      }
      curious+=((overBasket&&meal<0?1:0)-curious)*(1-exp(-dt*5.3))
      if(peek>=.82&&peek-dt<.82)wave=reply=10
      if(reply>=.74&&reply-dt<.74)wave=10
      if(respond&&peek>2.88){
        respond=false
        const turn=answers++%3
        if(turn===0)peek=0
        else if(turn===1&&wave>3.3){side*=-1;wave=.16;peek=10}
        else if(reply>3)reply=0
      }else if(waved&&meal<0)reply=0
      else if(near&&!watching&&wave>5&&peek>4&&reply>4&&meal<0){side*=-1;wave=.04}
      watching=near
      const pose=visitPose(t,wave,peek,side,x,y,false,reply)
      pose.idleTime=t
      pose.curious=curious
      if(peek>3&&reply>3){
        pose.turn+=.5*curious;pose.pitch-=.328*curious;pose.roll-=.123*curious
      }
      return meal<0?pose:lunchPose(pose,meal,trick)
    }
  }
}
