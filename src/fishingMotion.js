// Seconds and metres. +Z is the direction from the break to the lip of the ice.
const {sin,cos,PI,atan2,min,max}=Math
export const strike=1,breakup=1.23,dive=1.69,surface=3.04
export const release=7.68,bite=8.26,swallowed=9.21,duration=11.8
export function ease(x,a,b){
  const u=max(0,min(1,(x-a)/(b-a)))
  return u*u*(3-2*u)
}
const delta=a=>atan2(sin(a),cos(a))
export function catchPose(t,start,heading,side,quiet){
  const s=(a,b)=>ease(t,a,b),pulse=(a,b,c)=>s(a,b)-s(b,c)
  const v=min(1,max(0,(t-.224)/(strike-.224))),air=sin(PI*v)
  const leap=4*v*(1-v)*(quiet?.385:.82)
  // Gravity takes over after the short flex of the shelf, then buoyancy
  // brakes the descent. Keep the back submerged for a full beat.
  const fall=max(0,t-breakup)
  const depth=fall<.59?4.9*fall*fall:1.70569+.78431*(1-(1-min(1,(fall-.59)/.2713))**2)
  const swim=s(2.6,3.56),bob=pulse(3.16,3.59,4.04),reach=pulse(3.58,3.97,4.38)
  const brace=pulse(3.82,4.53,5.59),pull=s(4.48,5.52),kick=s(5.4,6.29),stand=s(6.05,6.81)
  const shake=pulse(6.57,6.88,7.23)*(quiet?.12:1)
  const wet=s(1.54,2.44)*(1-s(6.68,10.42))
  const bite1=pulse(8.3,8.42,8.62),bite2=pulse(8.69,8.81,8.99)
  const chew=pulse(9.08,9.21,9.35)+.78*pulse(9.4,9.52,9.7)+.5*pulse(9.76,9.87,10.03)
  const gulp=pulse(9.86,10.12,10.45)
  const joy=pulse(10.12,10.52,11.57)
  const windup=pulse(7.21,7.49,7.79),lift=s(7.49,7.89)-s(8.31,9.19)
  const toss=ease(t,release,bite)
  const y=leap-depth+1.485*swim+.118*bob+.185*brace+.438*pull+.44*kick+.127*stand+.078*reach
    -.046*pulse(4.2,4.54,4.88)+.059*pulse(5.48,5.86,6.37)
  const pitch=-.185*sin(2*PI*v)+.036*pulse(.965,1.047,1.18)
    +.324*pulse(1.2,1.64,2.14)-.465*pulse(2.6,3.085,3.71)
    -.162*bob-.259*brace-.164*pulse(5.1,5.53,6.24)-.165*reach
    +.059*pulse(6.17,6.44,6.78)+.035*windup-.055*lift-.025*joy
  const bank=side*(.088*pulse(1.24,1.71,2.23)+.052*sin(7*t)*brace+.043*shake*sin(26*t))
  // A repeat can start facing the opposite shore. Keep the existing
  // take-off direction and make the larger change of course underwater.
  const entry=(sin(start)*side<-.39?-side:side)*1.24
  const yaw=start+delta(entry-start)*s(.05,.9)+(.37*side-entry)*s(1.88,3.11)
    +(heading-.37*side)*s(3.37,4.13)-.122*side*s(6.61,7.31)+.033*shake*sin(t*26)
  const advance=-.32*(1-s(.225,1.04))+.11*swim+.497*s(3.37,4.44)+.672*pull+.86*kick+.826*stand
  const squat=.112*pulse(0,.147,.264)+.156*pulse(.954,1.064,1.32)+.081*pulse(6.08,6.4,6.71)
    +.049*windup+.024*chew+.036*pulse(10.16,10.4,10.98)
  const facing=side*max(-.14,1.01*Math.abs(sin(heading))-.174)
  // With a short shore the paws have to land facing the camera. Turn
  // only the neck after the pull-up so the bite reads in three-quarter view.
  const profile=.425*(1-ease(Math.abs(heading),.16,1.04))*(s(5.46,6.58)-s(9.44,10.49))
  const turn=-.235*side*s(3.28,3.92)+.107*side*s(4.62,6.33)
    +.117*shake*sin(t*26+.9)*side+(.125+.4*(1-Math.abs(sin(heading))))*side*lift
    +side*profile-(facing-.13*side)*s(9.51,10.63)
  const lick=pulse(10.62,10.88,11.17)
  // Hold a broad fish crosswise, open to receive it lengthwise, close
  // only once the fork of the tail is behind the tongue.
  const mouth=.422*s(2.22,2.71)+.166*s(7.65,7.97)-.157*bite1-.131*bite2
    -.098*s(8.44,8.99)-.164*s(8.92,9.18)-.326*s(9.13,9.27)
    +.127*(1-chew)*s(9.23,9.39)*(1-s(9.73,10))+.133*joy+.108*lick
  const close=pulse(.929,1.024,1.158)+pulse(1.36,1.6,3.3)+.9*shake+ .85*windup+
    .85*bite1+.65*pulse(9.035,9.195,9.3)+.85*gulp+.97*pulse(10.27,10.56,11.11)
  return {
    t,air,pitch,y,yaw,lean:bank,advance,squat,wet,look:turn,
    tilt:.118*sin(PI*v)-.15*pulse(1.03,1.23,1.68)+.112*bob+.127*brace+.054*reach
      -.106*shake*cos(t*26)-.217*windup+.811*lift+.126*s(7.45,7.8)
      -.065*(bite1+bite2+chew)+.194*gulp-.062*pulse(10.13,10.42,10.65)+.086*joy,
    cock:side*(-.11*shake*sin(t*26)+.146*joy-.064*windup),
    raise:-.08*pulse(1.047,1.22,1.6)+.146*bob+.125*brace+.03*joy+.051*lift-.024*chew+.019*joy*sin(16*t),
    control:s(0,.33)*(1-s(11.08,duration)),
    jaw:max(0,mouth)*(1-s(11.2,11.64)),blink:min(1,close),smile:joy,chew,
    gulp,throat:s(9.73,10.52),toss,lick,
    held:t>=2.33&&t<swallowed,
    // Each regrip advances the fish while its head stays inside the muzzle.
    feed:.172*s(8.28,8.58)+.263*s(8.66,8.94)+.451*s(8.99,swallowed),
    contact:1-s(1.2,1.54)+s(4.33,6.68),
    limb(front,sign){
      const near=sign===-side,delay=near?0:.19
      const paddle=sin(9*t+PI*(near?1:0))*(s(2.56,3.36)-s(3.59,4.29))
      const fold=pulse(1.06,1.45,2.03)
      if(!front){
        const exert=pulse(5.15+delay,5.79+delay,6.22+delay)
        const step=pulse(5.83+delay,6.27+delay,6.63+delay)
        return [sign*.07*exert,.08*exert+.22*step,-.34*exert+.344*step,.158*step]
      }
      // Plant two paw centres at fixed lake coordinates. Solve the inverse
      // chest transform; each paw releases for its own second and third step.
      const extend=s(3.59+delay,4.19+delay)
      const grab=pulse(3.68+delay,4.066+delay,4.23+delay)
      const step=pulse(4.98+delay,5.38+delay,5.78+delay)
      const finish=pulse(5.85+delay,6.25+delay,6.62+delay)
      const plant=extend*(1-s(6.36+delay,6.67+delay))
      const z=1.803+(near?.026:.097)+.748*s(4.98+delay,5.78+delay)+1.014*s(5.85+delay,6.62+delay)
      const dz=(z-advance)/1.095,dy=(.008-y)/1.095
      const along=cos(pitch)*dz-sin(pitch)*dy
      const up=(cos(pitch)*dy+sin(pitch)*dz-sign*.292*sin(bank))/(1-squat)
      const drift=.247*fold+.163*paddle
      return [sign*(.093*plant+.073*grab),plant*up+.174*grab+.17*step+.141*finish+.065*paddle,
        drift+plant*(along-.55)+.153*grab,-.125*grab-.064*(step+finish),
        plant*Math.tan(pitch)/(1-squat),plant,grab]
    }
  }
}
