'use strict'
// A second, mirrored observation of one crop of the SAME image. No new
// count or time sample is produced. All output uses full-picture coordinates.
const Zoom16=(()=>{
 const main=b=>[0,1,2,3,5,7].includes(b.cls)
 const height=b=>b.b-b.t
 const byScore=(a,b)=>b.score-a.score
 function plan(rows,hasStrips=false){
  const boxes=rows.filter(b=>b.cls===0),n=boxes.filter(b=>b.score>=.30).length
  const road=rows.filter(b=>main(b)&&b.cls&&b.score>=.2).length
  const far=boxes.filter(b=>height(b)<.21&&b.score>=.18).length
  if(n>18||!(road&&far||road>=2||n>=4||far>=3))return null
  // An existing three-strip pass already sampled every part of a distant
  // row at higher resolution. A further partial crop loses the two edges.
  if(hasStrips){
   const all=boxes.filter(b=>b.score>=.18),small=all.filter(b=>height(b)<=.11)
   if(small.length>=Math.max(5,all.length/2)&&small.some(b=>small.filter(q=>Math.abs(q.t-b.t)<.038).length>=.66*small.length))return null
  }
  const pts=boxes.filter(b=>b.score>.135&&height(b)<.46)
   .map(b=>[b.x,b.t+.3*height(b),Math.max(.04,.5-height(b))*Math.min(1,3*b.score)])
  // As on the server, keep the second pass for competing or weak
  // near detections. Close range alone does not exclude occlusion.
  if(!pts.length&&road<2){
   const near=boxes.filter(b=>b.score>=.30)
   const area=b=>height(b)*(b.r-b.l)
   const overlap=(a,b)=>Math.max(0,Math.min(a.r,b.r)-Math.max(a.l,b.l))*
    Math.max(0,Math.min(a.b,b.b)-Math.max(a.t,b.t))>.40*Math.min(area(a),area(b))
   if(near.length&&near.every((b,i)=>b.score>=.65&&!near.slice(0,i).some(a=>overlap(a,b))))return null
  }
  const side=.58
  let best=-Infinity,rect
  for(let i=0;i<9;i++)for(let j=0;j<9;j++){
   const x=side/2+(1-side)*i/8,y=side/2+(1-side)*j/8
   let score=-.002*(Math.abs(x-.5)+Math.abs(y-.5))
   for(const [a,b,w] of pts){
    const l=Math.abs(a-x),t=Math.abs(b-y)
    if(l<side*.45&&t<side*.41)score+=w*(1-.4*(l+t))
   }
   if(score>best){
    best=score;rect=[Math.max(0,x-side/2),Math.max(0,y-side/2),Math.min(1,x+side/2),Math.min(1,y+side/2)]
   }
  }
  return rect
 }
 function project(rows,[x,y,right,bottom]){
  const mapped=[],w=right-x,h=bottom-y
  for(const [cls,l,t,r,b,score] of rows){
   if(x>.001&&r>.992||right<.999&&l<.008||y>.001&&t<.008||bottom<.999&&b>.992)continue
   mapped.push([cls,x+w*(1-r),y+h*t,x+w*(1-l),y+h*b,score])
  }
  return mapped
 }
 async function crop(im,raw,decode,scan,hasStrips=false){
  if(!raw?.length)return null
  const region=plan(decode(raw),hasStrips)
  if(!region)return null
  canCount()
  const [x,y,r,b]=region,cv=document.createElement('canvas')
  cv.width=cv.height=512
  try{
   const ctx=cv.getContext('2d')
   ctx.imageSmoothingQuality='high';ctx.translate(512,0);ctx.scale(-1,1)
   ctx.drawImage(im,x*im.width,y*im.height,(r-x)*im.width,(b-y)*im.height,0,0,512,512)
   const rows=await scan(cv)
   return rows&&project(rows,region)
  }finally{cv.width=cv.height=1}
 }
 // One-to-one matching. A single object in the crop cannot reinforce two
 // neighbours. A clipped or unpaired box must pass a stricter threshold.
 function fuse(raw,zoom,overlap,keep){
  const clean=rows=>keep(rows.filter(x=>main(x)&&x.score>=.14).sort(byScore),.60)
  const orig=clean(raw),other=clean(zoom),matches=[],used=new Set(),both=[]
  for(const a of orig)for(const b of other)if(a.cls===b.cls){
   const ratio=overlap(a,b)
   if(ratio>=.28)matches.push({a,b,k:ratio+.25*Math.min(a.score,b.score)})
  }
  for(const {a,b} of matches.sort((a,b)=>b.k-a.k)){
   if(used.has(a)||used.has(b))continue
   used.add(a);used.add(b)
   const v={cls:a.cls,score:(a.score+b.score)*.5,agree16:true}
   for(const k of ['l','t','r','b'])v[k]=(a[k]*a.score+b[k]*b.score)/(a.score+b.score)
   v.x=(v.l+v.r)/2;v.y=v.b
   both.push(v)
  }
  for(const b of orig)if(!used.has(b))both.push(b)
  for(const b of other)if(!used.has(b))both.push({...b,zoom:true})
  const sizes=orig.filter(x=>x.cls===0&&x.score>=.31).map(height).sort((a,b)=>a-b)
  const mid=sizes[sizes.length>>1]||0,far=mid<.14,dense=sizes.length>=10&&mid<.30,near=mid>.23&&sizes.length>=3
  const threshold=dense?.35:far?.29:.32
  const traffic=[],persons=[],uncertain=[]
  for(const b of both.sort(byScore)){
   const margin=b.agree16?0:b.zoom?.15:.095
   if(b.score>=(b.cls===0?.36:b.cls===1?.31:.37)+margin)traffic.push({...b,checked16:true})
   if(b.cls!==0)continue
   const gap=b.agree16?0:b.zoom?(!dense&&far?.13:.15):dense||far?.055:near?.085:.06
   const edge=b.t<.007&&height(b)<.06?.14:0
   if(b.score>=threshold+gap+edge)persons.push(b)
   else if(!edge&&height(b)<.18&&b.score>=.235&&b.score+.13>=threshold+gap)uncertain.push(b)
  }
  return {persons:keep(persons,.60),uncertain:keep(uncertain,.48),fine:[...keep(traffic,.60),...raw.filter(b=>!main(b))].sort(byScore)}
 }
 return {plan,project,crop,fuse}
})()
