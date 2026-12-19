'use strict'
// RF-DETR Small runs on this computer's GPU in the offline package, or on
// our CPU endpoint. Both return normalized, non-identifying object geometry.
const Precision15=(()=>{
 const map=new Map([[1,0],[2,1],[3,2],[4,3],[6,5],[8,7],[15,13],[17,15],[18,16],[27,24],[28,25],[31,26],[33,28],[37,32],[39,34],[43,38],[44,39],[49,43],[50,44],[77,67],[84,73]])
 const side=512,n=side*side
 let model=null,loading=null,failed=false
 const included=()=>typeof disk15!=='undefined'&&!!disk15.RF15||!!window.RF15||!!model||failed
 async function init(probe){
  if(model||failed||!included())return
  if(!Detector.accelerated){failed=true;return}
  if(!loading)loading=(async()=>{
   try{
    const bytes=await resource('RF15')
    window.RF15=null
    model=await ort.InferenceSession.create(bytes,{executionProviders:['webgpu'],graphOptimizationLevel:'all'})
    await scan(probe)
   }catch{await disable()}
  })()
  return loading
 }
 async function disable(){
  const m=model
  failed=true;model=null
  try{if(m)await m.release()}catch{}
 }
 async function scan(im){
  if(!model)return null
  const cv=document.createElement('canvas')
  cv.width=cv.height=side
  const ctx=cv.getContext('2d',{willReadFrequently:true})
  ctx.imageSmoothingQuality='high';ctx.drawImage(im,0,0,side,side)
  const data=ctx.getImageData(0,0,side,side).data,planes=new Float32Array(3*n)
  for(let i=0;i<n;i++){
   planes[i]=(data[4*i]/255-.485)/.229
   planes[i+n]=(data[4*i+1]/255-.456)/.224
   planes[i+n*2]=(data[4*i+2]/255-.406)/.225
  }
  cv.width=cv.height=1
  const input=new ort.Tensor('float32',planes,[1,3,side,side])
  let out
  try{
   out=await model.run({pixel_values:input})
   const logits=out.logits.data,rects=out.pred_boxes.data,rows=[]
   if(logits.length!==27300||rects.length!==1200)throw Error('模型输出异常')
   for(let i=0;i<300;i++){
    let id=0
    const ix=91*i
    for(let k=1;k<91;k++)if(logits[ix+k]>logits[ix+id])id=k
    const c=map.get(id),score=1/(1+Math.exp(-logits[ix+id]))
    if(!Number.isFinite(score))throw Error('模型输出异常')
    if(c==null||score<.135)continue
    const x=rects[i*4],y=rects[i*4+1],w=rects[i*4+2],h=rects[i*4+3]
    const l=Math.max(0,x-w/2),r=Math.min(1,x+w/2),t=Math.max(0,y-h/2),b=Math.min(1,y+h/2)
    if(l+.00001<r&&t+.00001<b)rows.push([c,l,t,r,b,score])
   }
   return rows.sort((a,b)=>b[5]-a[5])
  }catch{await disable();return null}
  finally{input.dispose();if(out)for(const t of Object.values(out))t.dispose()}
 }
 function decode(rows){
  if(!Array.isArray(rows)||rows.length>300)throw Error('目标结果异常')
  return rows.map(a=>{
   if(!Array.isArray(a)||a.length!==6)throw Error('目标结果异常')
   const [cls,l,t,r,b,score]=a
   if(!Number.isInteger(cls)||cls<0||cls>=80||!(l<r&&t<b)||!a.slice(1).every(v=>Number.isFinite(v)&&v>=0&&v<=1))throw Error('目标结果异常')
   return {cls,l,t,r,b,x:(l+r)/2,y:b,score}
  })
 }
 function overlap(a,b){
  const area=k=>(k.b-k.t)*(k.r-k.l)
  const s=Math.max(0,Math.min(a.r,b.r)-Math.max(a.l,b.l))*Math.max(0,Math.min(a.b,b.b)-Math.max(a.t,b.t))
  return s/(area(a)+area(b)-s||1)
 }
 function keep(xs,limit){
  const out=[]
  for(const b of xs)if(!out.some(x=>x.cls===b.cls&&overlap(x,b)>limit))out.push(b)
  return out
 }
 function road(base,fine){
  if(!fine)return base
  const main=b=>[0,1,2,3,5,7].includes(b.cls)
  const known=keep(fine.filter(x=>main(x)&&(x.checked16||x.score>=(x.cls===0?.4:bike(x)?.36:.40))),.65)
  const extra=base.filter(x=>!main(x))
  for(const b of fine){
   if(main(b)||b.score<(b.cls===43?.65:.44))continue
   if(!extra.some(x=>x.cls===b.cls&&overlap(x,b)>.36))extra.push(b)
  }
  return [...known,...extra].sort((a,b)=>b.score-a.score)
 }
 function headsFirst(j,primary,locations){
  const map=j.density?.map,heads=(j.weak13||[]).filter(x=>x.source==='head'&&x.score>=.31)
  if(!map||heads.length<Math.max(18,primary.length*1.38))return null
  const estimate=CrowdMap.mass(map)
  if(estimate<Math.max(28,primary.length*1.9)||heads.filter(q=>q.score>=.39).length<12)return null
  // In a dense, multi-row scene a full-body model merges people in
  // adjacent rows. Preserve the head/body alignment and revisit only
  // distinct peaks with independent, localized density evidence.
  const out=[...j.boxes]
  const point=q=>q.cap||{x:q.x,y:q.source==='head'?(q.t+q.b)/2:q.t+.14*(q.b-q.t),
    w:(q.r-q.l)*(q.source==='head'?.5:.23),h:(q.b-q.t)*(q.source==='head'?.5:.13)}
  const placed=out.map(point)
  const crowded=estimate>=out.length*1.6&&locations?.length
  const candidates=crowded?locations.filter(h=>h[4]>=.26&&h[2]>0&&h[3]>0).map(([x,y,w,h,score])=>
   ({x,y:Math.min(1,y+h),l:Math.max(0,x-w),r:Math.min(1,x+w),t:Math.max(0,y-h),b:Math.min(1,y+h),score,cls:0,source:'head'})):heads
  for(const q of candidates.sort((a,b)=>b.score-a.score)){
   const v=point(q)
   if(placed.some(p=>Math.abs(p.x-v.x)<.66*(p.w+v.w)&&Math.abs(p.y-v.y)<.71*(p.h+v.h)))continue
   const r=Math.max(.018,Math.min(.04,1.35*Math.max(v.h,v.w)))
   if(CrowdMap.mass(map,[v.x-r,v.y-r,2*r,2*r])<(q.score>=.4?.12:.38))continue
   if(out.some(b=>Lens13.duplicate(q,b)))continue
   out.push({...q,crowd:true});placed.push(v)
  }
  if(out.length<primary.length)return null
  return out
 }
 function apply(j,raw,local=false,locations=[],magnified=null){
  if(raw==null)return j
  const result=firstPass(j,raw,local,locations,magnified)
  if(typeof Calibrate16==='undefined'||typeof Geometry16==='undefined')return result
  const evidence={raw,zoom:magnified,base:j.boxes,weak:j.weak13,passes:j.passes,heads:locations}
  const review=Calibrate16.revise(result,evidence,Geometry16,Lens13.duplicate)
  // A row of small people in a magnified view is under-represented in
  // general object annotations. Keep the localized votes for rechecking
  // instead of lowering a whole row to the global expected count.
  if(j.passes>=2&&review.boxes.length<result.boxes.length){
   const ps=raw.filter(x=>x[0]===0&&x[5]>=.18)
   const far=ps.filter(x=>x[4]-x[2]<.15)
   if(far.length>=Math.max(4,.59*ps.length)){
    const kept=new Set(review.boxes.map(b=>b.l+'-'+b.t+'-'+b.r+'-'+b.b))
    const boxes=result.boxes.map(b=>kept.has(b.l+'-'+b.t+'-'+b.r+'-'+b.b)?b:{...b,distant16:true})
    return {...result,boxes,fine:review.fine,uncertain:true}
   }
  }
  return review
 }
 function firstPass(j,raw,local,locations,magnified){
  const orig=decode(raw),people=orig.filter(b=>b.cls===0&&b.score>=.18)
  const fusion=magnified?.length&&typeof Zoom16!=='undefined'?Zoom16.fuse(orig,decode(magnified),overlap,keep):null
  const fine=fusion?.fine||orig
  const distant=keep(people.filter(x=>x.score>=.2&&x.b-x.t<=.085),.6)
  const tiny=distant.filter(x=>x.b-x.t<=.04)
  const weakScene=people.length>=3&&!people.some(x=>x.score>.54||x.b-x.t>.21)
  const small=people.filter(x=>x.score>=.3)
  const skyline=distant.length>=6&&distant.some(c=>distant.filter(x=>Math.abs(x.t-c.t)<.036).length>=.7*distant.length)
  const line=skyline&&j.passes>0&&small.filter(x=>x.b-x.t<.09).length>=.62*small.length&&
    small.filter(x=>x.b-x.t<.09&&x.score>=.42).length>=3
  const cutoff=weakScene&&tiny.length>=distant.length*.78&&tiny.length>=3?.2:
   weakScene?.24:people.length>=3&&people.every(x=>x.b-x.t<=.18)&&small.filter(b=>b.score>=.53).length<=3?.305:local?.39:.36
  const initial=fusion?.persons||keep(people.filter(x=>x.score>=cutoff||line&&x.b-x.t<.085&&x.score>=.255),.6)
  const original=j.boxes
  const packed=headsFirst(j,initial,locations)
  if(packed){
   const body=packed.filter(b=>b.source!=='head').length
   return {...j,boxes:packed,fine,fineCount:initial.length,body,extra:packed.length-body,
    density:{...j.density,added:(j.density.added||0)+packed.length-original.length},uncertain:true}
  }
  const paired=new Set()
  const boxes=initial.map(b=>{
   let best,hit=.32
   for(const v of original){
    if(paired.has(v)||v.source==='head')continue
    const ov=overlap(v,b)
    if(ov>hit){hit=ov;best=v}
   }
   if(best)paired.add(best)
   return {...b,source:best?.cap?'both':'body',cap:best?.cap,support:best?.score}
  })
  // A second scale or a head candidate may fill a gap. Never sum two totals,
  // count an occluded person by conjecture or generate a point from map mass.
  const dense=j.density&&CrowdMap.mass(j.density.map)>Math.max(16,initial.length*1.65)
  const weak=[]
  for(const b of original){
   if(paired.has(b)||boxes.some(x=>overlap(x,b)>.28||Lens13.duplicate(x,b,true)))continue
   const near=people.find(x=>overlap(x,b)>.36)
   const tiny=b.b-b.t<.15
   const strong=b.source==='both'&&b.score>=.56||b.score>=.7&&b.source!=='head'
   const cap=b.cap||b.source==='head'&&{x:b.x,y:(b.t+b.b)/2,score:b.score}
   if(cap&&boxes.some(x=>{
    const ref=x.cap||{x:x.x,y:x.t+.14*(x.b-x.t)}
    return Math.abs(cap.x-ref.x)<Math.max(.009,(x.r-x.l)*.36)&&Math.abs(cap.y-ref.y)<Math.max(.012,(x.b-x.t)*.18)
   }))continue
   const scaled=b.zoom||b.support>.25
   const corroborated=tiny&&near&&near.score>=(line?.2:.27)&&scaled&&(b.score>=.29||b.support>=.27)
   const far=line&&tiny&&b.score>=.24&&scaled||tiny&&b.source==='both'&&b.score>=.29&&b.cap?.score>=.41&&j.density&&
      CrowdMap.mass(j.density.map)>original.length*.9
   if(strong&&(!boxes.length||tiny||near)||corroborated||far||
      dense&&cap&&cap.score>=.5&&boxes.length<original.length||!initial.length&&b.score>=.48)boxes.push(b)
   else weak.push(b)
  }
  // A low-contrast distant candidate needs support at the expected
  // position of the head. Otherwise offer the place for a manual retake.
  const prompts16=[]
  if(fusion){
   for(const b of fusion.uncertain){
    if(boxes.some(a=>overlap(a,b)>.25||Lens13.duplicate(a,b,true)))continue
    const h=b.b-b.t,w=b.r-b.l
    const head=locations?.find(([x,y,d,v,score])=>score>.39&&
     Math.abs(x-b.x)<Math.max(.006,.36*w)&&Math.abs(y-(b.t+.13*h))<Math.max(.009,.17*h)&&v<h*.36)
    const p={x:b.x,y:b.t+.19*h}
    if(head&&b.score>.265&&(b.agree16||b.score>.35)&&!boxes.some(a=>{
      const anchor=a.cap||{x:a.x,y:a.t+.13*(a.b-a.t)}
      return Math.abs(head[0]-anchor.x)<Math.max(.008,(a.r-a.l)*.3)&&Math.abs(head[1]-anchor.y)<Math.max(.009,(a.b-a.t)*.13)
    })){
     const [x,y,w,h,score]=head
     boxes.push({...b,source:'both',cap:{x,y,w,h,score}})
    }else{
     weak.push({...b,source:'body'})
     if(prompts16.length<8&&prompts16.every(q=>Math.hypot(q.x-p.x,q.y-p.y)>.025))prompts16.push(p)
    }
   }
  }
  const old=boxes.length
  const done=Lens13.distinct(boxes)
  const count=done.length,body=done.filter(b=>b.source!=='head').length
  const unsure=weakScene||line||Math.abs(initial.length-original.length)>Math.max(1,count*.13)
  return {...j,boxes:done,fine,fineCount:initial.length,body,extra:count-body,matched:done.filter(b=>b.source==='both').length,
   merged13:(j.merged13||0)+old-count,prompts16,uncertain:!!(j.uncertain||unsure||prompts16.length),weak13:[...(j.weak13||[]),...weak]}
 }
 async function local(im,done,heads){
  const raw=await scan(im)
  const magnified=typeof Zoom16!=='undefined'?await Zoom16.crop(im,raw,decode,scan,done.passes>0):null
  return apply(done,raw,true,heads,magnified)
 }
 return {init,scan,road,apply,local,included,get ready(){return !!model},get failed(){return failed}}
})()
