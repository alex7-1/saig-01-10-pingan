'use strict'
// All matching is geometric in this photo or the immediately preceding samples.
const Lens13=(()=>{
 const mark=ViewMatch01.mark
 const clamp=(n,max=1)=>Math.max(0,Math.min(max,n))
 const size=b=>Math.max(.001,b.r-b.l)
 const tall=b=>Math.max(.001,b.b-b.t)
 const strength=b=>b.score+(b.source==='both'?.16:0)+(b.source==='head'?-.08:0)
 function duplicate(a,b,loose=false){
  const u=mark(a),v=mark(b),dx=Math.abs(u.x-v.x),dy=Math.abs(u.y-v.y)
  const w=Math.min(size(a),size(b)),h=Math.min(tall(a),tall(b))
  const ax=Math.min(a.r,b.r)-Math.max(a.l,b.l),ay=Math.min(a.b,b.b)-Math.max(a.t,b.t)
  const both=a.cap&&b.cap
  if(a.source==='manual'||a.source==='view'||b.source==='manual'||b.source==='view'){
   const point=a.source==='manual'||a.source==='view'?u:v,other=point===u?b:a
   return dx<.013&&dy<.016||Math.hypot(point.x-other.x,point.y-other.y)<.013
  }
  if(loose&&dx<Math.max(.007,w*.46)&&dy<Math.max(.009,h*.20))return true
  if(ax<=0||ay<=0)return false
  if(both&&dx>.49*(a.cap.w+b.cap.w)&&dy>.025*h)return false
  const area=ax*ay,iou=area/(size(a)*tall(a)+size(b)*tall(b)-area)
  if(iou>(loose?.39:.70)&&dx<.52*w&&dy<.21*h)return true
  if(a.source==='head'||b.source==='head'){
   const q=a.source==='head'?a:b,z=q===a?b:a
   const ref=z.cap||mark(z)
   return Math.abs(mark(q).x-ref.x)<size(q)*(loose?.64:.42)&&Math.abs(mark(q).y-ref.y)<tall(q)*(loose?.85:.56)
  }
  return dx<w*.16&&dy<h*.074&&iou>.44
 }
 function distinct(boxes){
  const good=new Set()
  for(const b of boxes.slice().sort((x,y)=>strength(y)-strength(x))){
   if(!Array.from(good).some(a=>duplicate(a,b)))good.add(b)
  }
  return boxes.filter(x=>good.has(x))
 }
 // Compare independent location evidence only. A map peak alone is never a person.
 function reconcile(joint,boxes,bodies,heads){
  const map=joint.density.map,estimate=CrowdMap.mass(map)
  const local=(x,y,r)=>CrowdMap.mass(map,[x-r,y-r,2*r,2*r])
  const distance=(b,x,y)=>Math.hypot(mark(b).x-x,mark(b).y-y)
  const missing=[],removed=new Set()
  if(boxes.length>=10&&estimate>boxes.length*.43&&estimate<boxes.length*.82){
   for(const b of boxes){
    if(b.source==='both'&&b.score>=.30||b.score>=.55||b.support>=.60)continue
    const p=mark(b),radius=Math.max(.012,Math.min(.045,.5*size(b)))
    const close=boxes.some(a=>a!==b&&strength(a)>strength(b)&&distance(a,p.x,p.y)<radius)
    if(close||b.zoom&&!b.cap&&b.score<.4||b.source==='head'&&local(p.x,p.y,.038)<.25||
       b.score<.28&&!b.cap&&b.support<.42)removed.add(b)
   }
  }
  if(joint.passes&&!joint.dense&&boxes.length>=5&&estimate>boxes.length*1.14&&estimate>=9){
   const budget=Math.min(Math.ceil(estimate-boxes.length),Math.ceil(boxes.length*.55))
   const eligible=(p,r)=>!boxes.concat(missing).some(b=>distance(b,p.x,p.y)<Math.max(.014,Math.min(.058,r+.27*(b.cap?.w||size(b)*.23))))
   for(const [x,y,w,h,score] of heads.slice().sort((a,b)=>b[4]-a[4])){
    if(missing.length>=budget||score<.255)break
    if(!w||!h||!eligible({x,y},Math.max(w,h)*.88))continue
    if(local(x,y,.035)<(score>=.42?.14:.34))continue
    const q={x,y:clamp(y+h),l:clamp(x-w),t:clamp(y-h),r:clamp(x+w),b:clamp(y+h),score,cls:0,source:'head',crowd:true}
    if(!boxes.concat(missing).some(b=>duplicate(b,q)))missing.push(q)
   }
   for(const b of bodies){
    if(missing.length>=budget)break
    if(b.score<.15||b.score>=.3||b.b-b.t>.21||!eligible(mark(b),size(b)*.40))continue
    if(local(mark(b).x,mark(b).y,.042)<.43||boxes.concat(missing).some(a=>duplicate(a,b,true)))continue
    missing.push({...b,source:'body',crowd:true})
   }
  }
  if(missing.length||removed.size){
   joint.uncertain=true
   joint.density.added+=missing.length
   joint.density.removed+=removed.size
  }
  return boxes.filter(b=>!removed.has(b)).concat(missing)
 }
 function finish(joint,bodies,heads){
  const prev=joint.boxes
  // A faint crop on a cut edge or a tiny, unconfirmed patch is easy to count twice.
  // Keep the weak signal available for short occlusions, without treating it as a new person.
  const support=joint.density&&CrowdMap.mass(joint.density.map)>=prev.length
  const confident=prev.filter(b=>b.score>=.55)
  const filtered=prev.filter(b=>{
   if(support||b.score>=.30||b.source==='head'||b.cap?.score>=.32||b.support>=.46||confident.length<3)return true
   if((b.t<.003||b.b>.997)&&!b.cap)return false
   return b.score>=.18||tall(b)>.12
  })
  const solid=joint.density?reconcile(joint,filtered,bodies,heads):filtered
  // A weak head inside an already counted torso is not independent
  // evidence. Keep it available for a second view, away from the floor total.
  const people=solid.filter(b=>b.source!=='head')
  const strongHeads=heads.filter(h=>h[4]>=.50).length
  const clear=people.length>=4&&strongHeads<=people.length*1.12
  const withheld=clear?solid.filter(q=>{
   if(q.source!=='head'||q.score>=.5)return false
   const c=mark(q)
   return people.some(b=>Math.abs(c.x-b.x)<=size(b)*.53&&c.y>=b.t-.02*tall(b)&&c.y<=b.t+.42*tall(b))
  }):[]
  const retained=solid.filter(b=>!withheld.includes(b))
  joint.boxes=distinct(retained)
  if(withheld.length)joint.uncertain=true
  joint.merged13=solid.length-joint.boxes.length
  joint.weakRemoved13=prev.length-filtered.length
  joint.extra-=prev.length-joint.boxes.length
  joint.matched=joint.boxes.filter(b=>b.source==='both').length
  joint.weak13=withheld.concat(prev.filter(b=>!filtered.includes(b))).concat(bodies.filter(b=>b.cls===0&&b.score>=.17&&b.score<.32)).concat(heads.filter(h=>h[4]>=.31).map(([x,y,w,h,score])=>({x,y:clamp(y+h),l:clamp(x-w),t:clamp(y-h),r:clamp(x+w),b:clamp(y+h),score,cls:0,source:'head'})))
  return joint
 }
 function region(p,z){
  const side=1/z
  return {x:clamp(p.x-side/2,1-side),y:clamp(p.y-side/2,1-side),side}
 }
 function crop(im,p,z){
  const r=region(p,z),cv=document.createElement('canvas'),w=im.videoWidth||im.naturalWidth||im.width,h=im.videoHeight||im.naturalHeight||im.height
  const scale=Math.min(1,1920/(Math.max(w,h)*r.side))
  cv.width=Math.round(w*r.side*scale);cv.height=Math.round(h*r.side*scale)
  const g=cv.getContext('2d',{alpha:false})
  g.imageSmoothingQuality='high';g.drawImage(im,w*r.x,h*r.y,w*r.side,h*r.side,0,0,cv.width,cv.height)
  return cv
 }
 function project(b,r){
  const x=v=>clamp(r.x+v*r.side),y=v=>clamp(r.y+v*r.side)
  const p={...b,l:x(b.l),r:x(b.r),t:y(b.t),b:y(b.b),x:x(b.x),y:y(b.y)}
  if(b.cap)p.cap={...b.cap,x:x(b.cap.x),y:y(b.cap.y),w:b.cap.w*r.side,h:b.cap.h*r.side}
  const a=mark(b)
  p.anchor={x:x(a.x),y:y(a.y)}
  return p
 }
 function match(base,boxes,r,zone=[0,0,1,1]){
  const fresh=[],matched=[],outside=[]
  for(const b of boxes){
   const q=project(b,r)
   if(!Logic.inside(q,zone)||(b.l<.004&&r.x>.001)||(b.r>.996&&r.x+r.side<.999)||(b.t<.004&&r.y>.001)||(b.b>.996&&r.y+r.side<.999)){
    outside.push(q);continue
   }
   if(base.some(a=>duplicate(a,q,true))||fresh.some(a=>duplicate(a,q,true)))matched.push(q)
   else fresh.push(q)
  }
  return {detected:boxes.length,duplicates:matched.length,matched,fresh,outside:outside.length}
 }
 async function inspect(im,base,p,z,zone){
  const t=performance.now(),cv=crop(im,p,z)
  try{
   const next=countOnline()?await CounterHost.run(cv):await JoinPeople.scan(cv)
   canCount()
   return {...match(base,next.boxes,region(p,z),zone),ms:Math.ceil(performance.now()-t)}
  }finally{cv.width=cv.height=1}
 }
 function focus(f){
  const a=Review01.report(f)
  if(a.length)return a[0]
  const boxes=f.boxes.filter(b=>Logic.inside(b,deskRegion)).sort((a,b)=>tall(a)-tall(b))
  if(boxes.length)return mark(boxes[0])
  return {x:(deskRegion[0]+deskRegion[2])/2,y:(deskRegion[1]+deskRegion[3])/2}
 }
 function signature(cv){
  const v=document.createElement('canvas');v.width=24;v.height=18
  const ctx=v.getContext('2d',{willReadFrequently:true});ctx.drawImage(cv,0,0,24,18)
  const px=ctx.getImageData(0,0,24,18).data
  const sig=Uint8Array.from({length:432},(_,i)=>(px[4*i]+2*px[4*i+1]+px[4*i+2])/4)
  // Downsample only for transient background agreement; never export the grid.
  v.width=96;v.height=72
  ctx.imageSmoothingQuality='high';ctx.drawImage(cv,0,0,96,72)
  const data=ctx.getImageData(0,0,96,72).data
  sig.grid=Uint8Array.from({length:96*72},(_,i)=>(data[i*4]+2*data[i*4+1]+data[i*4+2])/4)
  return sig
 }
 function advice(sig){
  const sorted=sig.slice().sort(),low=sorted[35],mid=sorted[216],high=sorted[396]
  if(mid<46&&high<130)return '光线偏暗，补光或换亮处再拍。'
  if(mid>211||low>135&&high>=250)return '亮处细节少，请避开逆光。'
  if(high-low<33)return '画面对比度低，请对焦后再拍。'
  if(mid<95&&high>179)return '明暗反差大，避开路灯，对准人群。'
  return ''
 }
 function motion(a,b){
  if(!a||!b)return 0
  let change=0
  for(let i=0;i<a.length;i++)if(Math.abs(a[i]-b[i])>29)change++
  return change/a.length
 }
 // Compare local texture at the same locations. A moving foreground
 // alone cannot establish that the camera was moved to a different street.
 function anchors(x,y){
  const a=x?.grid,b=y?.grid
  if(!a||!b)return false
  let strong=0,visible=0,edge=0
  const cells=new Set()
  for(let row=0;row<9;row++)for(let col=0;col<12;col++){
   let sa=0,sb=0,aa=0,bb=0,ab=0
   for(let v=0;v<8;v++)for(let u=0;u<8;u++){
    const i=96*(row*8+v)+col*8+u,h=a[i],k=b[i]
    sa+=h;sb+=k;aa+=h*h;bb+=k*k;ab+=h*k
   }
   const va=aa-sa*sa/64,vb=bb-sb*sb/64
   if(va<3600||vb<3600)continue
   visible++
   if(Math.abs(sa-sb)>64*30||(ab-sa*sb/64)<.74*Math.sqrt(va*vb))continue
   strong++
   if(row===0||row===8||col===0||col===11)edge++
   cells.add(Math.floor(row/3)*4+Math.floor(col/3))
  }
  return strong>=Math.max(7,.13*visible)&&cells.size>=4&&edge>=2
 }
 function steady(a,b,old,cur,change){
  if(anchors(a,b))return true
  if(!a||!b||cur?.length!==512||old?.length!==512||change>.60)return false
  let edge=0,total=0
  for(let i=0;i<432;i++)if(i<48||i>=384||i%24<2||i%24>=22){
   total++
   if(Math.abs(a[i]-b[i])<25)edge++
  }
  if(edge<total*.42)return false
  // Only global scene vectors already computed for these two adjacent
  // stills. Cross-camera or subject identity is never inferred.
  let dot=0
  for(let i=0;i<512;i++)dot+=old[i]*cur[i]
  return dot>=83e6||edge>=total*.82&&dot>=74e6
 }
 function track(){
  let last=[],at=0,scene,recent
  return function(joint,sig,t,vector){
   const shift=motion(sig,scene)
   const change=!!at&&shift>.27
   // A delayed request does not establish a location change. Keep the
   // event clock only when the two complete scenes agree. Short gap
   // recovery never uses the older person's position across this gap.
   const delayed=!!at&&t-at>2600
   const jump=!!at&&(t-at>5000||t<=at||delayed&&(!recent||!vector)||
    (delayed||change)&&!steady(sig,scene,recent,vector,shift))
   // A large gesture can invalidate nearby body matches while the camera
   // remains still. Reset those matches without discarding the event window.
   if(jump||change||delayed)last=[]
   const current=joint.boxes.map(b=>({b,p:mark(b),streak:1})),edges=[]
   for(const a of last)for(const b of current){
    const d=Math.hypot(a.p.x-b.p.x,a.p.y-b.p.y)
    if(d<Math.min(.055,.014+.19*tall(a.b)))edges.push({a,b,d})
   }
   const used=new Set()
   for(const {a,b} of edges.sort((x,y)=>x.d-y.d)){
    if(used.has(a)||used.has(b))continue
    used.add(a);used.add(b);b.streak=a.streak+1
   }
   const extra=[],pending=[]
   for(const a of last){
    if(used.has(a)||a.streak<2||t-at>1800||a.p.x<.04||a.p.x>.96||a.p.y<.04||a.p.y>.96)continue
    if(current.some(x=>duplicate(x.b,a.b,true)))continue
    const weak=joint.weak13.filter(x=>!extra.includes(x)&&Math.hypot(mark(x).x-a.p.x,mark(x).y-a.p.y)<Math.min(.022,.24*size(a.b)+.005))
     .filter(x=>x.source==='head'||Math.min(tall(x),tall(a.b))>.62*Math.max(tall(x),tall(a.b)))
     .sort((x,y)=>y.score-x.score)[0]
    if(weak&&!joint.boxes.concat(extra).some(b=>duplicate(b,weak,true))){
     extra.push(weak)
    }else if(current.some(x=>a.p.x>x.b.l-.018&&a.p.x<x.b.r+.018&&a.p.y>x.b.t-.035&&a.p.y<x.b.b))pending.push(a.p)
   }
   for(const x of extra)joint.boxes.push({...x,source:x.source||'body',recovered:true})
   joint.extra+=extra.length
   last=current;at=t;scene=sig;recent=vector
   return {jump,pending,recovered:extra.length}
  }
 }
 return {advice,region,crop,finish,focus,match,inspect,distinct,signature,track,duplicate,anchors}
})()
