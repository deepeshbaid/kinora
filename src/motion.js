import {Vector3 as V, Quaternion as Q,Matrix4,Euler} from 'three'
import clips from '../assets/clips.json' with {type:'json'}
export const rad=Math.PI/180
export const rot=(x=0,y=0,z=0)=>new Q().setFromEuler(new Euler(x*rad,y*rad,z*rad,'YXZ'))
export const clamp=(x,l=0,h=1)=>Math.max(l,Math.min(h,x))
const ease=t=>t*t*(3-2*t)
export const bind=[[0,.89,0],[0,1.002,0],[0,1.49,0],...[1,-1].flatMap(s=>[[.088*s,.89,0],[.079*s,.454,.001],[.073*s,.073,-.003],[.162*s,1.392,-.002],[.217*s,1.114,-.008],[.258*s,.887,.014]])].map(a=>new V(...a))
export const parents=[-1,0,1,0,3,4,1,6,7,0,9,10,1,12,13]
const yAxis=new V(0,1,0)
function skeleton(q,y){
 const joints=[],matrices=[]
 for(let i=0;i<15;i++){
 const p=parents[i]
 const j=i===0?new V(0,y,0):bind[i].clone().sub(bind[p]).applyQuaternion(q[p]).add(joints[p])
 joints.push(j)
 const shift=j.clone().sub(bind[i].clone().applyQuaternion(q[i]))
 matrices.push(new Matrix4().makeRotationFromQuaternion(q[i]).setPosition(shift))
 }
 const toes=[5,11].flatMap(i=>[new V(0,-.05,.18),new V(0,-.066,-.034)].map(v=>v.applyQuaternion(q[i]).add(joints[i])))
 const floor=Math.min(...toes.map(p=>p.y))
 return {joints,matrices,q,floor,toes}
}
export function degrees(a,b,c){
 const u=b.clone().sub(a),v=c.clone().sub(b)
 if(Math.min(u.length(),v.length())<.000001)return null
 return u.angleTo(v)/rad
}
export const measures=['Knee bend','Elbow bend','Hip angle','Arm elevation']
export function points(pose,metric=0,left=false){
 const j=pose.joints,k=left?3:9
 switch(metric){
 case 0:return [j[k],j[k+1],j[k+2]]
 case 1:return [j[k+3],j[k+4],j[k+5]]
 case 2:return [j[k+3],j[k],j[k+1]]
 case 3:return [j[k+3].clone().multiplyScalar(2).sub(j[k]),j[k+3],j[k+4]]
 }
}
export const angle=(pose,metric,left)=>degrees(...points(pose,metric,left))
const cached=new Map()
function take(id){
 if(!cached.has(id))cached.set(id,clips[id].map(row=>{const v=row.map(a=>a/1e4);return {y:v[0],q:bind.map((_,i)=>new Q().fromArray(v,1+i*4).normalize())}}))
 return cached.get(id)
}
function motion(clip,t){
 const frames=take(clip.take)
 const f=clip.a+t*(clip.b-clip.a),i=Math.floor(f),a=frames[i],b=frames[Math.min(frames.length-1,i+1)]
 const q=a.q.map((v,j)=>v.clone().slerp(b.q[j],f-i))
 const height=(a.y+(b.y-a.y)*(f-i))
 const s=skeleton(q,height)
 // Retarget to the atlas' leg length and ground the lowest foot except during flight.
 const air=clip.air?clip.air(t,height,s):0
 const shift=air-s.floor
 s.joints.forEach(v=>v.y+=shift);s.matrices.forEach(m=>m.elements[13]+=shift)
 return s
}
function designed(clip,t){
 const w=ease(clamp(Math.min(t,1-t)*2.6))
 const q=bind.map(()=>rot())
 const arm=(i,a,b=a)=>{const s=i===6?1:-1;q[i]=a.multiply(rot(0,0,-11*s));q[i+1]=(b===a?a.clone().multiply(rot(0,0,11*s)):b).multiply(rot(5,0,-10*s));q[i+2]=q[i+1].clone()}
 for(const i of [3,9]){
 const s=i===3?1:-1
 if(clip.id==='sprint'){
 // Opposite arms and legs. Periodic hip swing with recovery folded at the knee.
 const u=2*Math.PI*(t+(s===1?.5:0))
 const front=Math.cos(u),rise=Math.sin(u)
 q[0]=rot(14,9*Math.cos(t*2*Math.PI))
 q[1]=rot(22,-12*Math.cos(t*2*Math.PI))
 q[2]=rot(6,-3*Math.cos(t*2*Math.PI))
 q[i]=rot(-22-53*front,0,4*s)
 const flex=51+13*front-47*rise+31*Math.max(0,-rise)
 q[i+1]=rot(-22-53*front+flex,0,s*2)
 q[i+2]=rot(8+29*(1-front)+9*rise,0,s*2)
 const a=7+58*front
 arm(i+3,rot(a,0,s*11),rot(a-86+9*front,-s*14,5*s))
 }else if(clip.id==='squat'||clip.id==='chair'){
 const yoga=clip.id==='chair',bend=(yoga?76:115)*w
 q[0]=rot(18*w);q[1]=rot((yoga?22:34)*w);q[2]=rot(6*w)
 q[i]=rot(-bend*.72);q[i+1]=rot(bend*.28)
 arm(i+3,rot((yoga?-150:-90)*w,0,s*7))
 }else if(clip.id==='curl'){
 arm(i+3,rot(-7,0,s*7),rot(-12-125*w,0,s*8))
 }else if(clip.id==='raise'){
 arm(i+3,rot(-6*w,0,s*(11+81*w)))
 }else if(clip.id==='mountain'){
 arm(i+3,rot(0,0,s*(12+159*w)))
 }else if(clip.id==='warrior'){
 q[2]=rot(0,70*w)
 q[i]=i===3?rot(-85*w,90*w,0):rot(0,0,-53*w)
 q[i+1]=i===3?rot(4*w,90*w,0):q[i].clone()
 q[i+2]=rot(0,i===3?90*w:-7*w)
 arm(i+3,rot(0,0,s*(11+79*w)))
 }else if(clip.id==='tree'){
 if(i===3){
 q[i]=rot(-65*w,68*w,0);q[i+1]=rot(67*w,68*w,0);q[i+2]=rot(74*w,68*w,-28*w)
 }
 arm(i+3,rot(0,0,s*(12+139*w)),rot(0,0,s*(12+194*w)))
 }else if(clip.keys){
 const keys=clip.keys
 let k=0;while(k<keys.length-2&&t>keys[k+1][0])k++
 const a=keys[k],b=keys[k+1],f=ease(clamp((t-a[0])/(b[0]-a[0])))
 const turn=n=>rot(...a[n]).slerp(rot(...b[n]),f)
 q[0]=turn(1);q[1]=turn(2);q[2]=turn(3)
 const j=i===3?4:8
 q[i]=turn(j);q[i+1]=turn(j+1);q[i+2]=rot(Math.max(0,a[j+1][0]+(b[j+1][0]-a[j+1][0])*f)*.73)
 arm(i+3,turn(j+2),turn(j+3))
 }
 }
 const a=skeleton(q,.89)
 if(clip.id==='sprint')return skeleton(q,Math.max(.89-a.floor,.932+.056*Math.cos(4*Math.PI*t)))
 return skeleton(q,.89-a.floor)
}
const sports='Sport',yoga='Yoga',gym='Fitness'
const recorded=(id,name,cat,take,a,b,yaw,start,metric,cue,air)=>({id,name,cat,type:sports,take,a,b,duration:(b-a)/30,yaw,start,metric,cue,air})
const custom=(id,name,type,cat,yaw,metric,cue,keys)=>({id,name,cat,type,yaw,metric,cue,keys,duration:keys?2.4:type===yoga?5:3,start:keys?.6:.5})
// Absolute segment rotations for illustrative actions, ordered by normalized phase.
const bowl=[
[0,[2],[6],[0],[-25],[8],[-10],[-27],[11],[44],[8],[-10]],
[.31,[3,-19],[1,-33],[0],[-69],[12],[-137],[-160],[2],[12],[55],[26]],
[.48,[7,-15],[1,-27],[-3],[-39],[-8],[-163],[-154],[14],[48],[115],[117]],
[.63,[10],[15,4,-13],[0],[-22],[-16],[9],[-60],[23],[52],[182],[183]],
[.76,[13,13],[44,22,-11],[18],[-12],[16],[42],[-6],[41],[72],[264],[262]],
[1,[10],[19,38],[9],[16],[49],[22],[-19],[-26],[15],[-20],[-63]]]
const serve=[
[0,[2,-23],[10,-29],[2],[-7],[10],[-41],[-61],[8],[12],[-20],[-52]],
[.38,[0,-42],[-22,-44,6],[-21],[-46],[20],[-166],[-169],[-26,-18],[28],[19,0,-94],[94,0,-124]],
[.54,[0,-25],[-17,-14,-7],[-24],[-16],[1],[-106],[-137],[-7],[18],[158],[65]],
[.64,[9,5],[13,17,-14],[-18],[2],[5],[15],[-85],[19],[29],[190],[196]],
[.79,[12,29],[45,42,-13],[14],[-15],[12],[45],[-73],[46],[84],[-73,-29],[-101,-47]],
[1,[8,5],[18,23],[8],[-12],[12],[25],[-13],[4],[43],[-15],[-62]]]
export const library=[
{...custom('sprint','Sprint',sports,'Athletics',-68,0,'Watch the opposite arm and leg drive forward. Select a joint to follow its angle through the stride.'),duration:.65,start:.975},
recorded('run','Running','Athletics','09_01',0,21,-70,.34,0,'Follow the trailing heel as the knee folds, then watch the lower leg swing forward.',(t,h,s)=>clamp(s.floor-.075,0,.12)),
custom('bowl','Fast bowling',sports,'Cricket',-51,1,'Track the bowling arm through its overhead arc. This is an illustrative action without ball tracking.',bowl),
recorded('kick','Football kick','Football','10_03',2,66,-57,.58,0,'Compare the planted leg with the kicking leg. Scrub slowly through the swing.'),
recorded('shot','Jump shot','Basketball','124_05',68,129,-18,.56,1,'Notice when the shooting arm straightens relative to the jump.',(t,h)=>clamp(h-1.015,0,.38)),
custom('squat','Squat',gym,'Lower body',-68,0,'Track the knee and hip together on the way down. Compare the two sides at the bottom.'),
custom('warrior','Warrior II',yoga,'Virabhadrasana II',12,0,'Follow the bend in the front knee while the arms reach in opposite directions.'),
custom('serve','Tennis serve',sports,'Tennis',-31,1,'Compare the bend in the hitting elbow with the overhead arc in fast bowling.',serve),
recorded('pitch','Baseball pitch','Baseball','124_01',46,139,5,.64,1,'Watch the torso turn as the throwing arm moves from a bend toward extension.'),
recorded('jump','Broad jump','Athletics','124_11',22,65,-73,.5,0,'Compare the knee bend before takeoff with the bend on landing.',(t,h)=>clamp(h-1.01,0,.4)),
recorded('swing','Bat swing','Baseball','124_07',92,144,12,.55,3,'Rotate to see how the arms cross the body as the torso turns.'),
recorded('walk','Walking','Gait','07_01',12,48,-64,.44,2,'Compare this stride with running. Watch how far the trailing knee bends.'),
custom('tree','Tree pose',yoga,'Vrikshasana',14,0,'Watch the lifted leg turn out as the hands reach overhead.'),
custom('chair','Chair pose',yoga,'Utkatasana',-60,2,'Compare the angle between the trunk and thigh with the squat.'),
custom('mountain','Upward salute',yoga,'Urdhva Hastasana',6,3,'Watch both arms rise from the sides to an overhead reach.'),
custom('curl','Biceps curl',gym,'Upper body',-60,1,'Watch the forearm pivot around the elbow while the upper arm stays nearly still.'),
custom('raise','Lateral raise',gym,'Upper body',16,3,'Observe arm elevation from the front. Rotate to see how a side view hides the arc.'),
]
export const byId=id=>library.find(m=>m.id===id)
export const sample=(clip,t)=>clip.take?motion(clip,clamp(t)):designed(clip,clamp(t))
export const series=(clip,m,left,count=81)=>Array.from({length:count},(_,i)=>angle(sample(clip,i/(count-1)),m,left))
export const viewAngle=(triplet,camera)=>degrees(...triplet.map(v=>{const a=v.clone().applyMatrix4(camera.matrixWorldInverse);a.z=0;return a}))
export function describe(m,t){
 if(m.id==='sprint'||m.id==='run'||m.id==='walk')return ['First step','Mid-stride','Second step','Recovery'][Math.min(3,Math.floor(t*4))]
 if(!m.take&&!m.keys)return t<.38?'Entry':t<.62?'Hold':'Return'
 return t<.35?'Preparation':t<.68?'Action':'Follow-through'
}
