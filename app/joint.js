'use strict'
// Count a detected person once. A head can support one box, or supply a missing point.
const JoinPeople=(()=>{
 // Focus overlapping crops on the line of small or partial figures.
 function region(bodies,heads=[]){
  const y=bodies.filter(q=>q.score>=.2).map(q=>q.t+.24*(q.b-q.t)).sort((a,b)=>a-b)
  const main=bodies.filter(q=>q.score>=.3)
  const signals=heads.filter(h=>h[4]>=.30).map(h=>h[1]).sort((a,b)=>a-b)
  // A row of tiny, partly hidden heads can survive the first pass even
  // if large figures at the edge absorb the distant body detections.
  const weakRow=heads.filter(h=>h[4]>=.18&&h[3]<=.019&&h[2]<=.025)
  if(main.length<=10&&weakRow.length>=4&&main.length<=signals.length+2){
   const line=weakRow.map(h=>h[1]).sort((a,b)=>a-b)[weakRow.length>>1],centers=[]
   for(const [x,y,w] of weakRow){
    if(Math.abs(y-line)<.048&&!centers.some(a=>Math.abs(a-x)<Math.max(.018,1.5*w)))centers.push(x)
   }
   if(centers.length>=4&&centers.length>=main.length*.8)
    return {top:Math.max(0,Math.min(.61,line-.16)),size:.39,starts:[0,.305,.61]}
  }
  if(y.length<2){
   const weak=bodies.filter(b=>b.b-b.t<.16).map(b=>b.t+.18*(b.b-b.t)).sort((a,b)=>a-b)
   if(!weak.length&&signals.length<3)return null
   const center=signals.length>=3?signals[signals.length>>1]:weak[weak.length>>1]
   return {top:Math.max(0,Math.min(.38,center-.27)),size:.62,starts:[0,.38]}
  }
  const mid=y[y.length>>1],weak=bodies.some(q=>q.score<.42||q.b-q.t<.16)
  if(!weak&&signals.length<=main.length)return null
  const line=signals[signals.length>>1]
  const narrow=main.length<=14&&signals.length>=Math.max(3,main.length*1.15)&&
   (weak||main.length<=3)&&signals.filter(y=>Math.abs(y-line)<.115).length>=signals.length*.65
  if(narrow)return {top:Math.max(0,Math.min(.61,line-.16)),size:.39,starts:[0,.305,.61]}
  if(!weak)return null
  // Three narrower crops can resolve a row of small figures against a distant background.
  const remoteRow=main.length>=8&&bodies.length>main.length*1.3&&bodies.filter(b=>b.b-b.t<.10).length>bodies.length*.65
  const focused=main.length<4||remoteRow||bodies.length<main.length*1.8&&mid>.10&&mid<.9&&main.filter(b=>b.score>=.55).length>=main.length*.72&&
   main.filter(b=>b.b-b.t<.21&&Math.abs(b.t+.24*(b.b-b.t)-mid)<.08).length>=main.length*.7
  const z=focused?.39:.62
  return {top:Math.max(0,Math.min(1-z,mid-z*(focused?.44:.38))),size:z,starts:focused?[0,.305,.61]:[0,.38]}
 }
 function similar(a,b){
  const w=Math.min(a.r,b.r)-Math.max(a.l,b.l),h=Math.min(a.b,b.b)-Math.max(a.t,b.t)
  if(w<=0||h<=0)return 0
  const A=(a.r-a.l)*(a.b-a.t),B=(b.r-b.l)*(b.b-b.t)
  const iou=w*h/(A+B-w*h)
  if(Math.min(A,B)<=.09*Math.max(A,B)&&Math.min(a.b-a.t,b.b-b.t)<.4*Math.max(a.b-a.t,b.b-b.t))return iou
  return Math.max(iou,.54*w*h/Math.min(A,B))
 }
 function combine(bodies,heads,tiles=[],top=null){
  const body=bodies.filter(b=>b.cls===0&&b.score>=.12).map(b=>({...b})).sort((a,b)=>b.score-a.score)
  const main=body.filter(b=>b.score>=.3)
  const small=main.filter(b=>b.b-b.t<.15).length/Math.max(1,main.length)
  const sure=main.filter(b=>b.score>=.55).length/Math.max(1,main.length)
  // A line of distant spectators often has weak body signals. A scattered
  // scene with clear silhouettes needs stricter evidence before adding a point.
  const centers=main.map(b=>b.t+.12*(b.b-b.t))
  const band=Math.max(0,...centers.map(t=>centers.filter(y=>y>=t&&y<=t+.12).length))
  const dense=main.length>=15||heads.filter(h=>h[4]>.4).length>=18
  const clustered=band>=main.length*.55
  const heights=main.map(b=>b.b-b.t).sort((a,b)=>a-b)
  const span=heights[Math.floor(main.length*.85)]/heights[Math.floor(main.length*.15)]
  const distant=span>2.5&&small>.25&&sure<.8
  const cutoff=!dense?.52:!clustered?.46:distant?.25:.35-.08*band/Math.max(1,main.length)
  const list=[]
  for(const [x,y,w,h,score] of heads.slice().sort((p,q)=>q[4]-p[4])){
   if(score<.24||w<=0||h<=0||x<0||x>1||y<0||y>1)continue
   if(list.some(q=>{
    const f=score>=.55&&q.score>=.55?.40:.51
    return Math.abs(q.x-x)<f*(q.w+w)&&Math.abs(q.y-y)<f*(q.h+h)
   }))continue
   list.push({x,y,w,h,score})
  }
  const median=heights[heights.length>>1]||0
 const tiny=median>0&&median<.13
 const partial=main.length>=3&&list.length>0&&body.length>=1.7*main.length&&heads.filter(h=>h[4]>=.25).length<=main.length*1.5
 // Retain a full-view box when a crop confirms it. Reject cut edges and duplicate seams.
 const ambiguous=(dense||list.length>main.length*1.5)&&body.length>main.length*1.33&&(sure>=.7||median>.25)
 const fine=tiles.length===3
 const local=[]
 if(top!=null&&tiles.length)for(const [idx,arr] of tiles.entries()){
  for(const v of arr){
   const w=fine?.39:.62,x=idx*(fine?.305:.38)
   if(v.score<.12||idx<tiles.length-1&&v.r>=x+w-.002||idx>0&&v.l<=x+.002)continue
   if((v.t<=top+.002&&top>.002)||(v.b>=top+w-.002&&top+w<.998))continue
   local.push({...v,zoom:true})
  }
 }
 const all=body.slice()
 for(const p of local.sort((a,b)=>b.score-a.score)){
  let best=null,sim=fine&&main.length>=8 ? .48 : .32
  for(const v of all){
   const overlap=similar(v,p)
   if(overlap>sim){best=v;sim=overlap}
  }
  if(best){best.support=Math.max(best.support||0,p.score);continue}
  if(p.score>=(fine?.24:.30))all.push(p)
 }
 const pairs=[]
  for(const q of list)for(const b of all){
   const w=b.r-b.l,h=b.b-b.t
   const dx=Math.abs(q.x-b.x)/(w+.6*q.w),dy=(q.y-b.t)/h
   if(dx>.62||dy<-.2||dy>.52||q.h>h*.58)continue
   pairs.push({b,q,d:dx*dx+2*(dy-.13)**2-.35*q.score-.15*b.score+(b.zoom?.08:0)})
  }
  const seen=new Map(),covered=new Set(),boxes=[]
  for(const {b,q} of pairs.sort((a,b)=>a.d-b.d)){
   if(seen.has(b)||covered.has(q))continue
   seen.set(b,q);covered.add(q)
  }
  // Discard a burst of unsupported small boxes after magnification.
  // Distant foliage and logos can yield many detections in the same crop.
  const isolated=all.filter(b=>b.zoom&&!seen.has(b)).length
  const excess=fine&&main.length>=4&&isolated>main.length
  const retained=new Set()
  for(const b of all){
   const reliable=ambiguous||!list.length
   const strong=b.zoom?b.score>=(main.length<4?.26:fine?.24:.39):b.score>=.3||b.support>=(fine?.22:reliable?.46:.34)||(partial&&(b.score>=.20||b.support>=.24))
   const confirmed=!ambiguous&&seen.has(b)&&(b.zoom?b.score>=.4:b.score>=.18||b.support>=.12||!tiny)
   // Two independently scaled views can confirm a weak distant figure.
   const repeated=!reliable&&!b.zoom&&b.score>=.14&&b.support>=.16&&b.b-b.t<.09
   if(excess&&b.zoom&&!seen.has(b)&&!(tiny&&list.length<main.length*.65&&b.score>=.71&&b.b-b.t<.14))continue
   const faint=median>0&&median<.08&&main.length>=3&&body.length>main.length*1.3&&list.length<main.length*.8&&
    b.b-b.t<.13&&!b.zoom&&b.score>=.18
   if(strong||confirmed||repeated||faint){
    boxes.push({...b,cap:seen.get(b),source:seen.has(b)?'both':'body'});retained.add(b)
   }
  }
  for(const [b,q] of seen)if(!retained.has(b))covered.delete(q)
  let threshold=.52
  if(tiny&&sure<.35&&list.length>2*main.length)threshold=.30
  else if(sure>.85&&dense)threshold=tiny?.30:Math.max(cutoff,.36)
  else if(ambiguous)threshold=.59
  else if(tiny)threshold=.55
  else if(dense)threshold=main.length<body.length*.85&&sure<.55?.38:cutoff
  else if(median>.23&&sure<.95)threshold=.46
  else if(fine&&list.length>=main.length)threshold=.32
  for(const q of list){
   if(covered.has(q)||q.score<threshold)continue
   boxes.push({x:q.x,y:Math.min(1,q.y+q.h),l:Math.max(0,q.x-q.w),t:Math.max(0,q.y-q.h),r:Math.min(1,q.x+q.w),b:Math.min(1,q.y+q.h),score:q.score,cls:0,source:'head'})
  }
  return {boxes,uncertain:excess||tiny||ambiguous||isolated>=3,passes:tiles.length,body:main.length,extra:boxes.length-main.length,cutoff:threshold,dense,matched:boxes.filter(b=>b.source==='both').length}
 }
 function extend(joint,body,strips,y){
  if(strips.length===4&&joint.boxes.length<=3){
   const side=.29
   const found=[]
   for(let i=0;i<4;i++){
    const x=i*(1-side)/3
    for(const b of strips[i]){
     if(b.score<.35)continue
     if(b.t<=y+.002&&y>.002||b.b>=y+side-.002&&y+side<.998||
        i>0&&b.l<=x+.002||i<3&&b.r>=x+side-.002||b.b-b.t>.17)continue
     if(!joint.boxes.some(v=>similar(v,b)>.36))found.push({...b,source:'body',zoom:true})
    }
   }
   for(const b of found.sort((a,b)=>b.score-a.score)){
    if(joint.boxes.some(v=>similar(v,b)>.36))continue
    if(b.score<.55&&!body.some(v=>similar(v,b)>.3))continue
    joint.boxes.push(b);joint.extra++
   }
   joint.passes+=4
  }
  return joint
 }
 async function scan(im,main){
  const body=Detector.nms((main||await Detector.scan(im)).filter(b=>b.cls===0),.12,.46)
  const heads=await HeadNet.scan(im)
  let plan=region(body,heads)
  if(main&&!plan){
   const small=Detector.nms(main.filter(x=>[1,2,3,5,7].includes(x.cls)),.17,.48)
    .filter(x=>x.score<.47||x.b-x.t<.15).map(x=>x.t+.4*(x.b-x.t)).sort((a,b)=>a-b)
   if(small.length)plan={top:Math.max(0,Math.min(.38,small[small.length>>1]-.28)),size:.62,starts:[0,.38]}
  }
  const tiles=[],top=plan?.top??null
  const roads=[]
  if(plan){
   for(const x of plan.starts){
    canCount()
    const t=await Detector.scan(im,[x,top,plan.size,plan.size])
    tiles.push(Detector.nms(t.filter(b=>b.cls===0),.12,.46))
    if(main)for(const b of t){
     const s=plan.size
     if(b.score<.18||![0,1,2,3,5,7].includes(b.cls))continue
     if(b.t<=top+.002&&top>.002||b.b>=top+s-.002&&top+s<.998||
        b.l<=x+.002&&x>.002||b.r>=x+s-.002&&x+s<.998)continue
     roads.push(b)
    }
   }
  }
  const n=body.filter(b=>b.score>=.30).length
  const dense=!main||!n||n>=8||heads.filter(h=>h[4]>=.35).length>n+1||body.length>n+2||n>=4&&plan
  const map=dense?await CrowdMap.scan(im):null
  const joint=combine(body,heads,tiles,top)
  // Very small figures can vanish after the whole image is resized. Inspect
  // a narrow horizontal strip at native resolution when the coarse pass has little evidence.
  const hints=body.filter(b=>b.b-b.t<.20)
  if(!main&&joint.boxes.length<=3&&hints.length&&Math.max(im.width,im.height)>780){
   const line=hints.map(b=>b.t+.25*(b.b-b.t)).sort((a,b)=>a-b)[hints.length>>1]
   const side=.29,y=Math.min(1-side,Math.max(0,line-side*.39))
   const strips=[]
   for(let i=0;i<4;i++){
    canCount()
    const x=i*(1-side)/3
    const raw=await Detector.scan(im,[x,y,side,side])
    strips.push(Detector.nms(raw.filter(b=>b.cls===0),.35,.46))
   }
   extend(joint,body,strips,y)
  }
  const done=Lens13.finish(map?CrowdMap.apply(joint,map,heads):joint,body,heads)
  if(main)done.roads=Detector.nms(roads,.18,.46).slice(0,300)
  if(typeof Precision15!=='undefined'&&Precision15.ready)return Precision15.local(im,done,heads)
  return done
 }
 return {combine,region,scan,extend}
})()
