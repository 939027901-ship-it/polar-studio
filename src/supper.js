// World coordinates on the west floe. The rim, fish, hand targets and
// pointer hit region are registered to this one basket.
export const creel={x:1.096,y:.018,z:.225,radius:.357,rim:.443}
export const offerEnd=3.62,catchEnd=5.62,mealEnd=8.34
const {cos,sin,PI,max,min}=Math
const ease=(v,l,r)=>{const a=max(0,min(1,(v-l)/(r-l)));return a*a*(3-2*a)}
const mix=(a,b,k)=>a+(b-a)*k
const launchHeight=1.046+.288*ease(.55,.38,.63)
export const fishArc=f=>launchHeight+4*1.17*f*(1-f)

// A two-second flourish can be inserted while the bear presents the
// fish. Both ends of the insert use exactly the original cradle pose.
export function lunchPose(pose,age,trick){
  const elapsed=trick?max(0,min(catchEnd-offerEnd,age-offerEnd)):0
  const t=age-elapsed
  const s=(a,b)=>ease(t,a,b)
  const hold=(a,b,c,d)=>s(a,b)*(1-s(c,d))
  const pulse=(a,b,c)=>hold(a,b,b,c)
  const extra=age-offerEnd
  const hop=(a,b,c,d=b)=>trick?ease(extra,a,b)*(1-ease(extra,d,c)):0
  const watch=hold(.09,.58,1.27,2.29)
  const lean=hold(.34,.97,1.12,2.12)
  const lift=s(.99,1.62),centre=s(1.31,2.28)
  const show=hold(2.02,2.63,3.15,3.6)
  const dip=hop(0,.26,.55,.34)
  const toss=hop(.38,.63,1.64,1.39)
  const catchDip=hop(1.47,1.665,2)
  const windup=hop(.025,.55,1.99,1.47)
  const flight=trick?min(1,max(0,(extra-.55)/.92)):0
  const arc=4*flight*(1-flight)
  const turn=hold(3.65,4.55,5.46,6.21)
  const align=s(3.72,4.53)
  const biteA=pulse(4.6,4.77,4.96),biteB=pulse(5.09,5.24,5.44)
  const eat=.232*s(4.52,4.91)+.284*s(5.0,5.31)+.484*s(5.39,5.85)
  const chew=pulse(5.84,5.97,6.11)+.77*pulse(6.12,6.24,6.39)+.46*pulse(6.4,6.51,6.64)
  const gulp=pulse(6.42,6.78,7.16),lick=pulse(6.92,7.17,7.43)
  const happy=hold(6.39,6.97,7.84,8.33)
  const pat=hold(6.06,6.62,7.67,8.18)
  const drum=pat*(.5+.5*cos((t-6.68)*PI*4.5))
  const focus=hold(0,.4,7.76,mealEnd)
  const a=(key,value)=>{pose[key]=mix(pose[key],value,focus)}
  a('turn',.86*watch-.14*show+.755*turn-.094*happy+.452*windup)
  a('pitch',.259-.554*watch-.156*pulse(1.49,1.96,2.38)+.095*show+
    .742*arc-.183*dip-.104*windup-.27*catchDip+.113*turn+.204*eat*turn-.051*(biteA+biteB+chew)+.33*gulp+.116*happy)
  a('sway',-.233*lean+.037*show-.068*turn+.048*happy+.097*windup)
  a('roll',-.103*watch+.244*show-.12*windup-.114*turn+.162*happy)
  a('stretch',-.135*lean+.03*show-.085*dip+.071*toss-.126*catchDip+
    .047*turn+.092*gulp-.026*chew+.018*drum)
  a('jaw',.022+.056*show+.138*arc+.45*hold(3.94,4.49,5.46,5.84)-
    .104*biteA-.108*biteB+.148*chew+.091*lick+.041*happy)
  a('smile',max(show,happy))
  a('blink',max(pulse(.77,.86,.98),pulse(2.33,2.44,2.57),.83*catchDip,
    .49*biteA,.69*biteB,.98*hold(5.64,5.85,6.21,6.46),.93*hold(6.55,6.73,7.4,7.74)))
  a('breath',pulse(6.63,6.96,7.61))
  pose.lick=lick
  for(const k of ['raise','other','one','cover','sweep','otherSweep'])pose[k]*=1-focus
  pose.lunch={
    t,lean,lift,centre,show,turn,align,eat,pat,drum,flight,arc,
    // Gravity sets the flight. The paws stop at the launch height, then
    // recoil on receiving the weight of the fish.
    height:1.046+.092*show-.19*dip+.288*toss-.173*catchDip,
    lateral:.428*windup,
    cradle:hold(1.48,2.14,3.77,4.46),
    scoop:hold(.29,1.00,4.81,5.47),
    catchOpen:hop(.55,.82,1.47,1.24),
    beat:.31*hold(.01,.21,.57,.84)+.49*pulse(1.13,1.49,1.97)+
      .27*pulse(2.68,2.91,3.22)+.45*arc+.18*biteA+.11*biteB,
    roll:.302*(1-lift)-.19*sin(PI*centre)+.071*show+.025*sin(13*t)*show,
    refill:s(6.21,7.59)
  }
  return pose
}
