'use strict'
const RoadVision=(()=>{
 const supported=b=>b.cls===0||bike(b)||car(b)
 const overlap=(a,b)=>{
  const area=(x)=>(x.r-x.l)*(x.b-x.t)
  const v=Math.max(0,Math.min(a.r,b.r)-Math.max(a.l,b.l))*Math.max(0,Math.min(a.b,b.b)-Math.max(a.t,b.t))
  return v/(area(a)+area(b)-v||1)
 }
 const size=x=>Math.max(1e-8,(x.r-x.l)*(x.b-x.t))
 const coverage=(a,b)=>{
  const o=overlap(a,b)
  return o*(size(a)+size(b))/(1+o)/Math.min(size(a),size(b))
 }
 function consolidate(base,extra=[]){
  const pool=Detector.nms(base,.13,.48),weak=Detector.nms(extra,.18,.48)
  const rows=[]
  const missingRider=!pool.some(b=>!b.cls&&b.score>=.30)&&pool.some(b=>bike(b)&&b.score>=.30)
  for(const b of pool){
   if(!supported(b)){
    if(b.score>=(b.cls===43?.35:.3))rows.push(b)
    continue
   }
   const nearby=weak.filter(a=>a.cls===b.cls&&overlap(a,b)>.36).sort((a,b)=>b.score-a.score)[0]
   const evidence=b.score>=(!b.cls?.30:b.cls===1?.30:.33)||nearby&&b.score>=.16&&nearby.score>=.22
   if(!evidence)continue
   // Do not replace a clear full-frame detection with its better-scoring fragment.
   if(nearby&&nearby.score>b.score+.15&&
    (b.score<.52&&size(nearby)>.55*size(b)&&size(nearby)<1.9*size(b)||overlap(nearby,b)>.62))rows.push(nearby)
   else rows.push(b)
  }
  for(const x of weak){
   if(!supported(x)||x.score<(x.cls===0?(missingRider?.25:.54):.48))continue
   if(!rows.some(y=>y.cls===x.cls&&(overlap(x,y)>.24||bike(x)&&coverage(x,y)>.75)))rows.push(x)
  }
  // A low-confidence bicycle fragment contained in a comparable, complete
  // bicycle does not create a second crossing. Apply before score suppression.
  const complete=rows.filter(a=>!bike(a)||!rows.some(b=>bike(b)&&a!==b&&b.score>=a.score*.7&&
    coverage(a,b)>.73&&size(a)<size(b)*.6))
  return Detector.nms(complete,.15,.46).filter((x,i,a)=>!(bike(x)||car(x))||
   !a.slice(0,i).some(b=>b.cls!==x.cls&&(bike(b)||car(b))&&
    (overlap(b,x)>.62||coverage(b,x)>.82&&overlap(b,x)>.45)))
 }
 async function run(im,source){
  const raw=source||await Detector.scan(im)
  const base=Detector.nms(raw.filter(supported),.14,.46)
  const subtle=base.filter(x=>x.score<.47||x.b-x.t<.15)
  if(!subtle.length&&base.length>0)return consolidate(raw)
  const extra=[]
  if(subtle.length){
   const sorted=subtle.map(b=>b.t+(b.b-b.t)*.4).sort((a,b)=>a-b)
   const z=.655,y=Math.max(0,Math.min(1-z,sorted[Math.floor(sorted.length/2)]-.3))
   for(const x of [0,1-z]){
    const hits=await Detector.scan(im,[x,y,z,z],.18)
    for(const b of hits)if((x===0||b.l>x+.007)&&(x>0||b.r<x+z-.007)&&(y===0||b.t>y+.007)&&(y===1-z||b.b<y+z-.007))extra.push(b)
   }
  }
  return consolidate(raw,extra)
 }
 return {run,consolidate}
})()

const ReviewSignals=(()=>{
 // Compare actual local crops. A maximum-scoring region is a clue, never a detector box.
 function areas(f){
  const b=people(f).sort((a,b)=>(b.r-b.l)*(b.b-b.t)-(a.r-a.l)*(a.b-a.t))[0]
  const y=b?Math.min(.78,Math.max(.26,b.t+.66*(b.b-b.t))):.55
  const top=Math.max(0,Math.min(.52,y-.24))
  return [[.01,top,.64,top+.48],[.36,top,.99,top+.48]]
 }
 const contrast=m=>Math.max(m.刀具||0,m.长刃||0)-Math.max(m.雨伞||0,m.收伞||0,m.手杖||0,m.自拍杆||0,m.面包||0,m.扇子||0,m.纸卷||0,m.球拍||0)
 async function refine(im,f,n=0,local=true,crops=null){
  if(n&&n!==6)return
  const a=evaluateFrame(f)
  if(!a.knife||a.knifeRect||f.proposal||f.local15?.blade)return
  const opts=[]
  if(local||crops)for(const [i,r] of areas(f).entries()){
   const m=Detector.meaning(crops?crops[i]:await Detector.embed(im,r)),score=Math.max(m.刀具||0,m.长刃||0)
   if(contrast(m)>0&&score>22.5)opts.push({r,score:score+.5*contrast(m)})
  }
  const top=opts.sort((a,b)=>b.score-a.score)[0]
  if(top){f.proposal=top.r;return}
  // A scene-level clue does not locate the object. Give the operator a
  // wider view of the arms without presenting it as a detected item.
  const [b]=people(f).sort((a,b)=>(b.r-b.l)*(b.b-b.t)-(a.r-a.l)*(a.b-a.t))
  if(!b)return
  const side=Math.max(.35,Math.min(.5,(b.r-b.l)*.8))
  const left=Math.max(0,Math.min(1-side*2,b.x-side))
  const h=Math.max(.42,Math.min(.76,(b.b-b.t)*.78)),y=Math.max(0,Math.min(1-h,b.t+(b.b-b.t)*.54-h/2))
  f.proposal=[left,y,left+2*side,y+h];f.contextOnly=true
 }
 const ref=key=>({1:'核对人数和面积',2:'核对车道与进出',3:'核对姿势和时长',4:'核对前后动作',5:'核对是否排队',6:'放大核对物品',7:'逐图核对外观',8:'核对装束与大件',9:'核对检索结果'})[key]
 function now(f,a,p){
  const values={
   1:(a.n+' 人')+(a.level!=null?' · '+Logic.levels[a.level]:''),
   2:f.zoom>1?a.vehicles.length+' 辆':a.road.entered?'驶入 '+a.road.entered+' 辆':a.vehicles.length+' 辆',
   3:a.dec.down?'倒地 '+fallFmt(a.downTime)+' 秒':a.dec.mask||a.dec.parcel||a.dec.knife?'未见倒地':FallRules.classify(f).label,
   4:a.dec.fight?(a.fight.active?'动作待核':'观察动作'):!a.dec.knife&&!a.dec.mask&&conflictEvidence(f).pause?'动作已排除':'未见冲突',
   5:f.zoom>1?'局部暂停':a.held?'围聚 '+Math.floor(a.held)+' 秒':a.muted?'活动时段':a.delta>=p.rise?'新增 '+a.delta+' 人':a.group.pendingRise?'人数待核':a.group.groupSize>=p.min?'聚集 '+a.group.groupSize+' 人':a.delta?'新增 '+a.delta+' 人':'未见聚集',
   6:a.dec.knife?(!a.dec.knifeRect&&a.dec.confidence<50?'长物待核':'长刃待核'):'未见长刃',
   7:possible(f).length+' 个目标',
   8:!p.mask?'未开启':!a.active?(within(f.t,p.start,p.end)&&f.t<(p.enabledAt||0)?'启用前拍摄':'时段外'):a.dec.parcel?'大件待核':a.dec.mask?'遮挡 '+Math.floor(a.maskTime)+' 秒':f.dark08?'暗处补拍':'未触发',
   9:'抓拍查图'
  }
  return values
 }
 function singleNote(n,f,a){
  if(a.hints[n])return a.hints[n]
  if(n===4&&a.dec.fight)return '动作待核，需连续图'
  if(n===3&&a.dec.down)return '疑似倒地，继续计时'
  if(n===2&&a.ban.length)return '区内有车，未见驶入过程'
  if(n===8&&a.active&&a.dec.mask)return '遮挡候选，继续计时'
  if(n===8&&a.active&&f.dark08)return '光线太暗，请补拍'
  return ''
 }
 return {refine,now,singleNote,ref}
})()
