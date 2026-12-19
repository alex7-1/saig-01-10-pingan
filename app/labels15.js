'use strict'
// A pin names a visible clue, never an identity. Coordinates are normalized
// to the exact still that produced the result, including a manual crop.
const Labels15=(()=>{
 const good=r=>Array.isArray(r)&&r.length===4&&r.every(x=>Number.isFinite(x)&&x>=0&&x<=1)&&r[2]>r[0]&&r[3]>r[1]
 const clamp=x=>Math.max(0,Math.min(1,x))
 const area=b=>Math.max(0,b.r-b.l)*Math.max(0,b.b-b.t)
 const grow=(r,d=.012)=>[clamp(r[0]-d),clamp(r[1]-d),clamp(r[2]+d),clamp(r[3]+d)]
 const near=(a,b)=>Math.hypot((a[0]+a[2]-b[0]-b[2])/2,(a[1]+a[3]-b[1]-b[3])/2)
 const covers=(q,b)=>q[0]<=b.x&&b.x<=q[2]&&q[1]<=b.y&&b.y<=q[3]
 const main=f=>people(f).filter(b=>b.score>=.32).sort((a,b)=>area(b)-area(a))
 function single(list){
  if(!list.length||area(list[0])<.025||list[1]&&area(list[1])>.28*area(list[0]))return null
  return list[0]
 }
 function pair(list){
  if(list.length<2)return null
  const top=list.filter(b=>area(b)>=area(list[0])*.13)
  if(top.length<2)return null
  const peers=top.filter(b=>Math.abs(b.x-top[0].x)<(b.r-b.l+top[0].r-top[0].l)*.93&&Math.abs(b.y-top[0].y)<.28)
  return peers.length>=2?peers:null
 }
 const words='刀具 长刃 雨伞 收伞 自拍杆 扇子 球拍 纸卷 手杖 面包 全脸面具 完整面具 日常口罩 口罩 节庆装扮 传统服饰 大箱 超大包裹 行李箱 普通快递 拥抱 倒地 平躺 系鞋带 蹲拍 蹲姿 坐姿 站立 休息 走路 冲突 表演 日常遮挡 蹲下 坐下 街景 空白 人群 骑车 电动车 汽车'.split(' ')
 const items='垂剑 剑身 带剑 剑尖 伞柄 持棍 空手 大纸箱 小纸盒 硬面具 普通穿戴 日常持物'.split(' ')
 // Merging two body detectors may shorten a rectangle when a carton
 // conceals the person's torso. Accept a unique, closely aligned overlap.
 // In a crowd an ambiguous association stays a scene clue.
 function matched(f,r){
  const bodies=people(f),exact=bodies.find(b=>near(rect(b),r)<.01)
  if(exact)return exact
  const w=r[2]-r[0],h=r[3]-r[1],a=w*h
  if(a<.028)return
  const aligned=bodies.filter(b=>{
   const dx=Math.abs(b.l+b.r-r[0]-r[2])*.5
   if(dx>.18*Math.min(w,b.r-b.l)||b.score<.30)return false
   const both=Math.max(0,Math.min(r[2],b.r)-Math.max(r[0],b.l))*Math.max(0,Math.min(r[3],b.b)-Math.max(r[1],b.t))
   return both>=.8*Math.min(a,area(b))&&both>=.58*(a+area(b)-both)
  })
  if(aligned.length===1)return aligned[0]
 }
 function targetsOf(f,outfit){
  const selected=[]
  for(const b of main(f)){
   const a=area(b)
   if((b.score<.4&&!(outfit&&f.m.大纸箱>=27))||a<.028||Math.max(b.r-b.l,b.b-b.t)<.23)continue
   if(selected.some(x=>Math.max(0,Math.min(x.r,b.r)-Math.max(x.l,b.l))*Math.max(0,Math.min(x.b,b.b)-Math.max(x.t,b.t))>.66*a))continue
   selected.push(b)
   if(selected.length===6)break
  }
  return selected
 }
 async function regions(cv,f,ctx,outfit=false,selected=ctx?[]:targetsOf(f,outfit)){
  if(ctx)return (ctx.areas||[]).map(([r,v],j)=>({r,m:Object.fromEntries([...words,...items].map((k,i)=>[k,(i<41?v[i]:ctx.items16?.[j]?.[i-41])/1000])),upper:v.slice(41).map(x=>x/1000)}))
  if(selected.length<2)return []
  async function inspect(b){
   const dx=Math.min(.235,(b.r-b.l)*.53)
   let l=clamp(b.l-dx),r=clamp(b.r+dx)
   for(const a of selected){
    if(Math.min(a.b,b.b)<=Math.max(a.t,b.t))continue
    const overlap=selected.length>=3?.14*Math.min(a.r-a.l,b.r-b.l):0
    if(a.l>=b.r-overlap)r=Math.min(r,(a.l+b.r)/2)
    if(a.r<=b.l+overlap)l=Math.max(l,(a.r+b.l)/2)
   }
   const m=Detector.meaning(await Detector.embed(cv,[l,b.t,r,clamp(b.b+.04)]))
   const upper=[],face=Math.max(m.全脸面具,m.完整面具)
   const normal=Math.max(m.日常口罩,m.口罩,m.节庆装扮,m.传统服饰)
   const consider=selected.length<4||face>=25.8||m.硬面具>=m.普通穿戴+.2||face>=normal+.45
   if(outfit&&consider&&b.b-b.t>.32&&(b.b-b.t)*f.h>(b.r-b.l)*f.w*1.12&&face>=23.5&&face>normal-2.2&&(face<28||face<normal+1.8)){
    const pad=(b.r-b.l)*.26
    const u=Detector.meaning(await Detector.embed(cv,[Math.max(l,b.l-pad),b.t,Math.min(r,b.r+pad),clamp(b.t+.4*(b.b-b.t)+.04)]))
    upper.push(Math.max(u.全脸面具,u.完整面具),Math.max(u.日常口罩,u.口罩,u.节庆装扮,u.传统服饰))
   }
   const long=Math.max(m.刀具,m.长刃),gap=long-Math.max(m.雨伞,m.自拍杆,m.扇子,m.面包,m.收伞,m.纸卷,m.球拍,m.手杖)
   if(long>25.6&&m.刀具>24.5&&gap>.45&&gap<2.15){
    const edge=Math.min(.045,(b.r-b.l)*.14)
    const u=Detector.meaning(await Detector.embed(cv,[clamp(l-edge),b.t+.42*(b.b-b.t),clamp(r+edge),clamp(b.b+.04)]))
    if(!upper.length)upper.push(0,0)
    upper.push(u.刀具,u.长刃,Math.max(u.雨伞,u.自拍杆,u.扇子,u.面包,u.收伞,u.纸卷,u.球拍,u.手杖))
   }
   return {r:rect(b),m,upper}
  }
  if(typeof ScenePool16!=='undefined'&&ScenePool16.ready)return Promise.all(selected.map(inspect))
  const rows=[]
  for(const b of selected)rows.push(await inspect(b))
  return rows
 }
 async function locate(cv,f,ctx,outfit=false){
  const selected=ctx?[]:targetsOf(f,outfit)
  const parallel=!ctx&&typeof ScenePool16!=='undefined'&&ScenePool16.ready
  const scene=evaluateFrame(f),zones={},all={}
  const choose=(key,r,score,confidence=null,detail=null)=>{
   const rows=all[key]??=[]
   const dup=rows.find(x=>near(x.r,r)<.035)
   if(dup&&dup.score>=score)return
   if(dup)rows.splice(rows.indexOf(dup),1)
   rows.push({r,score,confidence,detail})
   rows.sort((a,b)=>b.score-a.score)
   zones[key]=rows[0]
  }
  async function hands(){
   if(ctx||typeof Edge16==='undefined')return ctx?.arms16||[]
   const targets=selected.length>=2?selected.map(rect):main(f).filter(b=>b.score>=.4&&area(b)>=.028).slice(0,1).map(rect)
   async function examine(r){
    const edge=Edge16.side(cv,r)
    if(!Edge16.usable(edge)||!good(edge.r))return null
    const part=async box=>{
     const m=Detector.meaning(await Detector.embed(cv,box))
     const hard=Math.max(m.雨伞,m.自拍杆,m.扇子,m.面包,m.收伞,m.纸卷,m.球拍,m.手杖,m.伞柄,m.持棍)
     return [1000*Math.max(m.刀具,m.长刃),1000*Math.max(m.垂剑,m.剑身,m.带剑,m.剑尖),1000*hard]
    }
    let votes=await part(edge.r),low=Math.min(votes[0],votes[1]),gap=low-votes[2]
    const weak=edge.score<.68||edge.spread<.38
    // A long thin reflection can be either an exposed prop or the shaft
    // of an everyday item. Independently check the area next to the grip.
    if(low>=25500&&gap>=-2200&&(weak||gap<1200)){
     const close=await part(Edge16.handle(cv,r,edge)),strength=Math.min(close[0],close[1])
     if(strength>=29000&&strength-close[2]>Math.max(650,gap))votes=close
     else if(weak)return null
    }else if(weak)return null
    return [r,edge.r,...votes]
   }
   if(parallel)return (await Promise.all(targets.map(examine))).filter(Boolean)
   const result=[]
   for(const r of targets){const item=await examine(r);if(item)result.push(item)}
   return result
  }
  // Body and held-object checks read the same immutable pixels. Use the
  // shared offline queue, then merge in input order, never completion order.
  let arms,areas
  if(parallel){
   const parts=await Promise.allSettled([regions(cv,f,ctx,outfit,selected),hands()])
   for(const p of parts)if(p.status==='rejected')throw p.reason
   areas=parts[0].value;arms=parts[1].value
  }else{
   areas=await regions(cv,f,ctx,outfit,selected)
   arms=await hands()
  }
  const folded=[]
  for(const [r,detail,metal,sword,alternative] of arms){
   if(!people(f).some(b=>near(rect(b),r)<.01))continue
   const gap=(Math.min(metal,sword)-alternative)/1000
   // A narrow crop can hide the canopy of a closed umbrella. Consult
   // both the wider view of this particular arm and the detector box.
   const owner=areas.find(x=>near(x.r,r)<.01)?.m
   const umbrellas=f.boxes.filter(b=>b.cls===25&&b.score>=.56&&
    Math.max(0,Math.min(detail[2],b.r)-Math.max(detail[0],b.l))*
    Math.max(0,Math.min(detail[3],b.b)-Math.max(detail[1],b.t))>.58*area(b))
   const handle=owner&&Math.max(owner.伞柄,owner.收伞,owner.雨伞)
   const umbrella=umbrellas.length>0
   if(umbrella&&handle>27&&handle>Math.max(owner.长刃,owner.刀具)+1.2)continue
   // If recompression made the two strongest categories nearly tied,
   // corroborate the proposed line on the original, uncompressed still.
   const local=gap> -2.2&&gap<=1.2&&Math.min(metal,sword)>=26750&&typeof Edge16!=='undefined'?Edge16.side(cv,r):null
   // An almost continuous reflected edge across most of the lower arm
   // crop is a separate check on the camera image. Treat ties as uncertain.
   const continuous=local&&local.score>.94&&local.spread>.88&&local.guard>.56&&near(local.r,detail)<.045&&
    (gap>.15||Math.min(metal,sword)>=28500&&local.score>.975)
   // If a detected closed umbrella lacks a bright crosspiece and the
   // reflection breaks before the tip, its central shaft is insufficient.
   if(umbrellas.some(b=>b.score>=.67)&&gap<1.2&&local&&local.guard<.14&&local.spread<.83&&
      local.score<.92&&near(local.r,detail)<.045){
    folded.push(r)
    continue
   }
   if(umbrella&&Math.min(metal,sword)<29000&&gap<2.1&&!(continuous&&handle<27&&umbrellas.every(b=>b.score<.72)))continue
   const stable=local&&local.score>.88&&local.spread>.75&&near(local.r,detail)<.05&&
    (gap>.18||Math.min(metal,sword)>=30000&&Math.abs(local.slope)>=.36&&local.score>.9&&local.spread>.78)
   // A dim oblique prop can lose the colour vote after compression. Both
   // local prompts and a long, continuous reflection must support it.
   // Do not turn the ambiguous item into a statement about its holder.
   const oblique=!umbrella&&owner&&local&&Math.abs(local.slope)>=.36&&local.spread>=.69&&
    local.score>=.85&&local.end>=.75&&near(local.r,detail)<.05&&Math.min(metal,sword)>=28500&&
    owner.长刃>=25.8&&owner.长刃>handle+.25&&handle<26.5
   // A narrow, nearly vertical prop can be lost when the full picture
   // contains several other people. Keep an ambiguous vote tentative even
   // when the original pixels show a continuous ridge and a crosspiece.
   const vertical=!umbrella&&local&&owner&&near(local.r,detail)<.038&&local.score>.965&&
    local.spread>.94&&Math.abs(local.slope)<.17&&local.guard>=.22&&
    owner.长刃>=25&&owner.长刃>=handle-.15&&handle<27&&Math.min(metal,sword)>=27000
   // A narrow object with a crosspiece and a continuous bright shaft
   // may still be a prop or a tool. Preserve the region for review when
   // its wide crop is inconclusive, with the weaker long-object wording.
   const crossbar=!umbrella&&owner&&local&&near(local.r,detail)<.035&&local.score>.985&&
    local.spread>.96&&local.guard>=.27&&Math.abs(local.slope)<.17&&gap>-.95&&gap<=0&&
    Math.min(metal,sword)>=28000&&owner.长刃>=24.5&&handle<26&&owner.长刃>handle-1
   if(continuous||oblique||vertical||crossbar||metal>=28000&&sword>=28000&&(gap>1.15||Math.min(metal,sword)>=29000&&gap>.55||stable))
    choose('blade',r,55+gap,Math.round(100/(1+Math.exp(-gap))),detail)
  }
  const highest=Math.max(0,...areas.map(x=>x.upper[0]||0))
  const strongestBox=Math.max(0,...areas.map(x=>x.m.大纸箱||0))
  for(const {r:raw,m,upper} of areas){
   const b=matched(f,raw)
   if(!b)continue
   const r=rect(b)
   const part={w:f.w,h:f.h,m,boxes:[b]},d=evaluateFrame(part)
   const normal=Math.max(m.日常口罩,m.口罩,m.节庆装扮,m.传统服饰)
   const face=Math.max(m.全脸面具,m.完整面具)
   const long=Math.max(m.长刃,m.刀具)
   const hard=Math.max(m.雨伞,m.自拍杆,m.扇子,m.面包,m.收伞,m.纸卷,m.球拍,m.手杖)
   const parcel=Math.max(m.大箱,m.超大包裹)
   if(d.down&&(scene.down||Math.max(m.倒地,m.平躺)>25)&&!(typeof Context16!=='undefined'&&Context16.seated(f,b)))choose('down',r,Math.max(m.倒地,m.平躺))
   const [u,v]=upper
   const stable=face>=26.5&&face>normal-1.15&&(u>=26.3&&u>v-1.15||face>=28)
   // If the upper-body evidence leans towards normal wear, a close
   // score by itself cannot label a bystander next to another signal.
   const specific=u>v||u>=28.5||face>=26||m.硬面具>=m.普通穿戴+.5
   const supportUpper=specific&&u>=27.6&&u>=v-.95&&face>=24.2&&face>normal-1.15
   const full=m.硬面具>=26&&m.硬面具>m.普通穿戴+1&&face>normal-1.25&&face>=25
   // Evidence from a standing neighbour must not spill onto a person
   // lying beside them. A horizontal subject needs its own strong signal.
   const upright=(r[3]-r[1])*f.h>(r[2]-r[0])*f.w
   const secondView=u>=28.5&&u>v+.12&&face>=23.5&&face>normal-1.5
   // An everyday medical mask can outrank all other cues in the wide
   // view. Require consistent evidence on this particular upper body.
   const medical=u>0&&v>u+2.25
   const borrowed=highest>=29&&u>0&&u<highest-3.1&&v>u+.5&&face<26
   const corroborated=u>=29&&u>=v-1.45&&face>=23.5&&face>normal-1.85
   // In a wide view, allow two moderately strong cover votes to support
   // each other when the upper region and full garment are both visible.
   const garment=areas.length>=3&&b.t>.018&&b.b<.98&&b.b-b.t>.46&&u>=28&&u>=v-1.5&&
     face>=25.5&&face>normal-1&&m.硬面具>=25.5&&m.硬面具>m.普通穿戴+.7
   const covered=upright?!medical&&!borrowed&&(scene.mask&&face>=25&&face>normal-1.6||stable||supportUpper||secondView||full||corroborated||garment):
      full&&face>normal+1&&face>=27
   if(outfit&&covered&&(typeof Context16==='undefined'||Context16.upright(f,b,m,u,v)))
    choose('cover',r,face+.3*(face-normal)+.4*((u||face)-face))
   // For several people a single package can dominate the scene. The
   // neighbour's crop needs its own size and object evidence as well.
   const oversized=f.m.大纸箱>=27&&f.m.大纸箱>f.m.小纸盒+1.5&&m.大纸箱>=27.5&&
     m.大纸箱>Math.max(m.小纸盒+.9,m.日常持物+1)&&parcel>=27.3
   const competing=strongestBox>m.大纸箱+2&&m.大纸箱<=m.小纸盒+1.5
   const boxSupport=!Number.isFinite(m.大纸箱)||!competing&&m.大纸箱>=26.5&&m.大纸箱>m.日常持物+.7
   const dominant=m.大纸箱>=29&&m.大箱>=29&&m.超大包裹>=28.5&&m.大纸箱>m.小纸盒+2&&m.大纸箱>m.日常持物+1.5
   const localBox=m.大纸箱>=28&&m.大纸箱>Math.max(m.小纸盒+1.5,m.日常持物+1)&&
     parcel>=28&&(Math.max(f.m.大箱,f.m.超大包裹)>27||areas.length>=3&&dominant)&&upright&&r[3]-r[1]>.32
   if((scene.parcel&&boxSupport||oversized||localBox)&&parcel>26&&parcel>m.行李箱+1&&
      (typeof Context16==='undefined'||!Context16.foodbox(f.m)))choose('parcel',r,parcel)
   // A global similarity can be low when another subject dominates the
   // image. Require both blade cues, a gap to lookalikes and scene support.
   const strong=long>=28&&m.刀具>=27&&long-hard>.7
   const contrast=long>=27&&m.刀具>=26&&long-hard>1.1
   const support=(strong||contrast)&&(Math.max(f.m.长刃,f.m.刀具)>24.8||long>hard+1.4&&d.knife)
   const [,,metal,blade,other]=upper
   const second=Math.max(metal,blade)
   const consistent=m.长刃>27.5&&m.刀具>26.5&&blade>27.5&&metal>26.5
   const twice=long>26.3&&long-hard>.75&&second>27&&metal>25.8&&
    (second-other>.8&&long-hard+second-other>2||consistent&&second-other>.5&&long-hard+second-other>1.5)
   // A raised arm can dominate an action crop. Ignore a weak suggestion
   // when the second view of a hand contradicts it during contact.
   const armOnly=scene.fight&&!scene.knifeRect&&second<=other&&metal<26&&long-hard<2
   const atTable=typeof Context16!=='undefined'&&Context16.meal(f.m)&&long<28&&!twice
   const umbrellaOnly=folded.some(x=>near(x,r)<.015)&&!scene.knifeRect&&long<29&&!(consistent&&second>other+1.6)
   // In a group a pole or staff can occupy most of one narrow crop.
   // Keep independent arm evidence but reject the weak body-only vote.
   const pole=areas.length>=4&&!scene.knife&&!twice&&long<27&&m.刀具<26&&
    f.m.持棍>=Math.max(f.m.长刃,f.m.刀具)&&Math.max(f.m.长刃,f.m.刀具)<24
   if(!armOnly&&!atTable&&!umbrellaOnly&&!pole&&(d.knife&&(scene.knife||long>26.5&&long>hard+2)||support||twice))
    choose('blade',r,long+.5*(long-hard),d.confidence)
  }
  if(outfit&&typeof Context16!=='undefined'&&Context16.dark){
   if(all.cover?.length){
    const clear=all.cover.filter(x=>!Context16.dark(cv,x.r))
    if(clear.length){
     all.cover=clear;zones.cover=clear[0]
    }else{
     delete all.cover;delete zones.cover;f.dark08=true
    }
   }else if(scene.mask){
    const b=single(main(f))
    if(Context16.dark(cv,b?rect(b):[0,0,1,1]))f.dark08=true
   }
  }
  const picked=Object.fromEntries(Object.entries(zones).map(([k,v])=>[k,v.r]))
  if(!Object.keys(picked).length)return
  f.local15=picked
  f.local15.all=all
  if(picked.blade&&!scene.knifeRect){
   const [l,t,r,b]=picked.blade,dx=Math.min(.235,(r-l)*.53)
   f.proposal=zones.blade.detail||[clamp(l-dx),t+(b-t)*.22,clamp(r+dx),clamp(b+.04)]
   f.local15.confidence=zones.blade.confidence
  }
  if(picked.down){
   const b=people(f).find(b=>near(rect(b),picked.down)<.01)
   if(b)f.pose={down:true,box:b,label:'疑似倒地'}
  }
 }
 function pickup(f,a,p){
  const marks=[],ps=main(f),lead=single(ps),d=a.dec,z=f.zoom>1
  const add=(n,kind,label,r,text,triggered,approx=false,detail=null,extra={})=>{
   if(!liveUnit(n))return
   if(!good(r)){approx=true;r=[.025,.045,.975,.955]}
   const exact=good(detail)?detail:null
   marks.push({n,kind,label,r:r.slice(),text,triggered:!!triggered,approx,detail:exact?.slice()||null,...extra})
  }
  const regions=f.local15?.all||{}
  if(d.down){
   const b=FallRules.classify(f).box
   const candidates=regions.down||[{r:b&&rect(b)}]
   for(const {r} of candidates){
    const chain=r&&a.clocks?.down?.find(o=>near(o.r,r)<.01)
    const sec=chain?.seconds??a.downTime
    const triggered=chain?FallRules.triggered(chain,f.fallLimit??p.down):!!a.hints[3]
    add(3,'down','疑似倒地',r,'倒地姿态 · 已观察 '+fallFmt(sec)+' 秒',triggered,!r,null,{seconds:sec,refs:chain?.refs})
   }
  }
  if(d.knife){
   const located=regions.blade||[],sharp=d.knifeRect,part=f.proposal
   let used=false
   for(const candidate of located){
    const [l,t,r,b]=candidate.r,dx=Math.min(.235,(r-l)*.53)
    const linked=!used&&sharp&&sharp[3]>=t+.13*(b-t)&&sharp[1]<=b&&Math.max(l,sharp[0])<Math.min(r,sharp[2])
    if(linked)used=true
    const focus=linked?sharp:candidate.detail||[clamp(l-dx),t+(b-t)*.22,clamp(r+dx),clamp(b+.04)]
    const frame=linked?[Math.min(l,sharp[0]),Math.min(t,sharp[1]),Math.max(r,sharp[2]),Math.max(b,sharp[3])]:candidate.r
    const weak=!linked&&Number.isFinite(candidate.confidence)&&candidate.confidence<50
    add(6,'blade',weak?'长物待核':'疑似持刀',frame,weak?'手持长物 · 核对形状':'疑似长刃 · 请核对手持物',a.hints[6],!linked,focus,
     {confidence:linked?d.confidence:candidate.confidence??d.confidence})
   }
   if(!located.length){
    const found=f.local15?.blade
    const candidates=sharp?ps.filter(b=>Math.max(b.l,sharp[0])<Math.min(b.r,sharp[2])&&
      sharp[3]>=b.t+.13*(b.b-b.t)&&sharp[1]<=b.b):[]
    const carrier=found||(candidates.length===1?rect(candidates[0]):null)
    if(carrier){
     const r=sharp?[Math.min(carrier[0],sharp[0]),Math.min(carrier[1],sharp[1]),Math.max(carrier[2],sharp[2]),Math.max(carrier[3],sharp[3])]:carrier
     add(6,'blade','疑似持刀',r,'疑似长刃 · 请核对手持物',a.hints[6],!sharp,sharp||part)
    }else if(sharp)add(6,'blade','疑似长刃',grow(sharp,.018),'疑似长刃 · 核对物品',a.hints[6],false,sharp)
    else add(6,'blade',f.contextOnly?'持物区待核':'长刃待核',part,'疑似长刃 · 局部待核',a.hints[6],true)
   }
  }
  if(a.active&&p.mask){
   if(d.mask){
    for(const {r} of regions.cover||[{r:f.local15?.cover||lead&&rect(lead)}]){
     const sec=(r&&a.clocks?.cover?.find(o=>near(o.r,r)<.01))?.seconds??a.maskTime
     add(8,'cover',r?'疑似遮面':'遮面待核',r,'全脸遮挡候选 · 已观察 '+fallFmt(sec)+' 秒',sec>=p.linger,!r,null,{seconds:sec})
    }
   }
   if(d.parcel){
    for(const {r} of regions.parcel||[{r:f.local15?.parcel||lead&&rect(lead)}])
     add(8,'parcel','大件待核',r,'疑似超大包裹 · 核对物品',true,!r)
   }
  }
  if(d.fight){
   const group=pair(ps)
   add(4,'contact',a.fight.active?'疑似冲突':'动作待核',group&&grow(hull(group)),'接触动作 · 核对前后图',a.hints[4],!group||group.length>2)
  }
  if(!z){
   const members=f.countBoxes||people(f)
   const visible=members.filter(b=>covers(p.roi,b)&&!(p.white&&covers(p.white,b)))
   const clustered=a.group.groupSize>=p.min
   const pending=a.group.pendingRise>0&&!a.hints[5]
   // A corroborated cluster gets a location even on the first still.
   // The separate time and rise conditions still control formal prompts.
   const cluster=!a.muted&&(clustered||a.hints[5])?Motion15.cluster(visible,p):null
   const supported=cluster?.points?.filter(b=>b.score>=.30||b.source==='manual'||b.source==='both').length||0
   if(!a.muted&&(a.hints[5]||pending||clustered&&(a.held>0||supported>=p.min||a.group.groupSize>=p.min*2||visible.filter(b=>b.b-b.t>.14).length>=p.min))){
    const r=cluster?.points?.length?grow(hull(cluster.points)):visible.length?grow(hull(visible)):p.roi
    add(5,'group',a.hints[5]?(a.held>=p.dwell?'疑似围聚':'人数突增'):pending?'人数待核':'围聚观察',r,
     a.hints[5]||(pending?'可能新增 '+a.group.pendingRise+' 人 · 等待复核':
     '局部聚集 '+(cluster?.points.length||a.group.groupSize)+' 人 · 核对停留时间'),a.hints[5],!cluster)
   }
   for(const b of a.vehicles){
    const r=rect(b)
    const crossed=a.road.arrivals?.some(x=>near(x,r)<.001)
    const speed=a.road.maxspeed>=p.speed&&a.road.fastest&&near(a.road.fastest,r)<.001
    if(!crossed&&!speed&&!a.ban.includes(b))continue
    // Keep all traffic detections and crossings. A distant, low-score
    // fragment hidden behind pedestrians in an unconfigured scene does
    // not warrant its own actionable pin without independent support.
    if(!crossed&&!speed&&!p.roadReady&&!bike(b)&&b.score<.5&&area(b)<.008&&
      ps.some(o=>o.score>=.7&&Math.max(0,Math.min(o.r,b.r)-Math.max(o.l,b.l))*
       Math.max(0,Math.min(o.b,b.b)-Math.max(o.t,b.t))>area(b)*.5))continue
    add(2,bike(b)?'bike':'vehicle',crossed?'驶入待核':speed?'穿行待核':'区内车辆',r,
      (bike(b)?'非机动车':'机动车')+' · '+(crossed?'疑似驶入禁行区':speed?'疑似快速穿行':'画面内车辆，未见驶入过程'),crossed||speed)
   }
   if(a.hints[1]){
    const region=members.filter(b=>covers(p.roi,b))
    add(1,'crowd',Logic.levels[a.level]+'客流',region.length?grow(hull(region)):p.roi,a.hints[1],true)
   }
  }
  return marks
 }
 // These short-lived region keys only merge adjacent signals in this camera
 // session. Changing zoom, viewpoint or point starts a new set of keys.
 function assign(h,f,marks){
  const recent=(h.pinMemory||[]).filter(x=>f.t>=x.seen&&f.t-x.seen<=([3,8].includes(x.n)?6500:3500)),used=new Set()
  for(const m of marks){
   const radius=m.n===2?.37:m.n===1||m.n===5?.42:.21
   const past=recent.filter(x=>x.kind===m.kind&&!used.has(x)&&near(x.r,m.r)<radius)
     .sort((a,b)=>near(a.r,m.r)-near(b.r,m.r))[0]
   if(past)used.add(past)
   m.key=past?.key||m.kind+'-'+(++h.pinSerial)
   m.seen=f.t
  }
  h.pinMemory=marks.concat(recent.filter(x=>!used.has(x)))
  return marks
 }
 // Reuse a captured key only for a nearby mark of the same kind. A new
 // region after a reconfiguration must not overwrite an old screenshot.
 function replay(f,a,p){
  const marks=pickup(f,a,p),known=(f.pins15||[]).slice()
  for(const [j,m] of marks.entries()){
   const same=known.filter(x=>x.kind===m.kind&&good(x.r)).sort((x,y)=>near(x.r,m.r)-near(y.r,m.r))[0]
   if(same&&near(same.r,m.r)<.08){
    known.splice(known.indexOf(same),1)
    m.key=same.key
   }else m.key='still-'+f.id+'-'+m.kind+'-'+j
  }
  return marks
 }
 function summary(mark){
  const {n,kind,key,r,detail,label,approx,triggered,text,confidence}=mark
  return {n,kind,key,r:[...r],detail:detail?[...detail]:null,label,approx,triggered,text,confidence}
 }
 return {good,near,pickup,assign,replay,summary,single,main,locate,regions}
})()
